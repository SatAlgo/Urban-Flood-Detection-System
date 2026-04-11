import os
import subprocess
from fastapi import APIRouter
from fastapi.responses import JSONResponse

router = APIRouter()
working_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

@router.post("/trigger-gee")
def trigger_gee():
    try:
        script_path = os.path.join(working_dir, "notebooks", "04_satellite_imagery_gee.py")
        
        # Determine the correct python executable to use (from virtual environment)
        python_exe = os.path.join(working_dir, ".venv", "Scripts", "python.exe")
        if not os.path.exists(python_exe):
            python_exe = "python" # fallback
            
        result = subprocess.run([python_exe, script_path], cwd=working_dir, capture_output=True, text=True)
        
        if result.returncode == 0:
            return JSONResponse({"status": "SUCCESS", "message": "Copernicus Satellite extraction synchronized and completed locally!"})
        else:
            return JSONResponse({"status": "ERROR", "message": result.stderr or result.stdout}, status_code=500)
            
    except Exception as e:
        return JSONResponse({"status": "ERROR", "message": str(e)}, status_code=500)

import glob
import base64

@router.get("/sar-feed/{city}")
def get_city_sar(city: str):
    city = city.lower()
    raw_dir = os.path.join(working_dir, "data", "raw", city)
    tifs = glob.glob(os.path.join(raw_dir, "*_flood_sar_*.tif"))
    if not tifs:
        return JSONResponse({"status": "ERROR", "message": f"No SAR feed available for {city.upper()}. Try pressing Sync to query Earth Engine space parameters."}, status_code=404)
        
    target = tifs[0] # Grabs the first active satellite hit for this city
    try:
        import rasterio
        import numpy as np
        from PIL import Image
        import io
        
        with rasterio.open(target) as src:
            # Rasterio reads as (bands, height, width)
            img_array = src.read().astype(np.float32)

        # Structure correction for 2D/3D matrices
        if img_array.ndim == 3:
            if img_array.shape[0] == 1:
                # Single band (VV): Convert to (H, W, 3) for RGB preview
                img_array = np.squeeze(img_array, axis=0)
                img_array = np.stack([img_array] * 3, axis=-1)
            elif img_array.shape[0] == 3:
                # 3-band: Transpose to (H, W, 3)
                img_array = np.transpose(img_array, (1, 2, 0))
            else:
                # Multi-band: Take first band and stack
                img_array = img_array[0]
                img_array = np.stack([img_array] * 3, axis=-1)
        elif img_array.ndim == 2:
            img_array = np.stack([img_array] * 3, axis=-1)

        # Optical normalization to uint8 bounds
        arr_min = np.nanmin(img_array)
        arr_max = np.nanmax(img_array)
        if arr_max > arr_min:
            img_norm = (img_array - arr_min) / (arr_max - arr_min)
        else:
            img_norm = img_array
            
        img_uint8 = (img_norm * 255).astype(np.uint8)

        img_pil = Image.fromarray(img_uint8)
        buf = io.BytesIO()
        img_pil.save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
        
        return {"status": "SUCCESS", "image_base64": b64, "filename": os.path.basename(target)}
    except Exception as e:
        return JSONResponse({"status": "ERROR", "message": str(e)}, status_code=500)

