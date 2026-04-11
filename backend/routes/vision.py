import os
import base64
import json
from io import BytesIO
from datetime import datetime

import numpy as np
import pandas as pd
import requests as req_lib
from fastapi import APIRouter, HTTPException
from PIL import Image
from pydantic import BaseModel

# Lazy TensorFlow import — handles CPU DLL failures gracefully
tf = None
load_model = None
K = None
BinaryCrossentropy = None
_TF_LOAD_ERROR = None

try:
    import tensorflow as _tf
    from tensorflow.keras.models import load_model as _load_model
    from tensorflow.keras import backend as _K
    from tensorflow.keras.losses import BinaryCrossentropy as _BCE
    tf = _tf
    load_model = _load_model
    K = _K
    BinaryCrossentropy = _BCE
    print("[vision] TensorFlow loaded successfully.")
except Exception as _e:
    _TF_LOAD_ERROR = str(_e)
    print(f"[vision] WARNING: TensorFlow unavailable — vision inference disabled. ({_TF_LOAD_ERROR[:120]})")

router = APIRouter()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODEL_PATH = os.path.join(BASE_DIR, "models", "vision", "resnet50_sar_segmentation.h5")

_cnn_model = None
_flood_inventory = None
_target_dates = None
_rain_cache = {}


# ── Model Loading ──────────────────────────────────────────────────────────────

def dice_coef(y_true, y_pred, smooth=1e-6):
    y_pred = K.flatten(y_pred)
    y_true = K.flatten(y_true)
    intersection = K.sum(y_true * y_pred)
    return (2.0 * intersection + smooth) / (K.sum(y_true) + K.sum(y_pred) + smooth)

def dice_loss(y_true, y_pred):
    return 1.0 - dice_coef(y_true, y_pred)

def bce_dice_loss(y_true, y_pred):
    return BinaryCrossentropy()(y_true, y_pred) + dice_loss(y_true, y_pred)

def iou_metric(y_true, y_pred, smooth=1e-6):
    y_pred = K.cast(y_pred > 0.5, 'float32')
    y_true = K.flatten(y_true)
    y_pred = K.flatten(y_pred)
    intersection = K.sum(y_true * y_pred)
    union = K.sum(y_true) + K.sum(y_pred) - intersection
    return (intersection + smooth) / (union + smooth)

def get_model():
    global _cnn_model
    if tf is None:
        raise RuntimeError(
            f"TensorFlow is not available on this machine (DLL load failed). "
            f"Vision inference is disabled. Error: {_TF_LOAD_ERROR}"
        )
    if _cnn_model is None:
        if not os.path.exists(MODEL_PATH):
            raise RuntimeError(f"Model file not found: {MODEL_PATH}")
        
        _cnn_model = load_model(MODEL_PATH, compile=False)
        _cnn_model.compile(optimizer='adam', 
                           loss=bce_dice_loss, 
                           metrics=['accuracy', iou_metric])
        print(f"CNN loaded. Output: {_cnn_model.output_shape}")
    return _cnn_model


# ── Historical Data Loading ────────────────────────────────────────────────────

def load_historical_data():
    global _flood_inventory, _target_dates
    if _flood_inventory is None:
        try:
            inv_path = os.path.join(BASE_DIR, "data", "raw", "India_Flood_Inventory_v3.csv")
            _flood_inventory = pd.read_csv(inv_path)
        except Exception as e:
            print(f"Flood inventory load failed: {e}")
            _flood_inventory = pd.DataFrame()

    if _target_dates is None:
        try:
            dates_path = os.path.join(BASE_DIR, "data", "processed", "target_flood_dates.json")
            with open(dates_path) as f:
                _target_dates = json.load(f)
        except Exception:
            _target_dates = {}


def get_city_rain_stats(city_lower):
    """Load hourly rain CSV and return stats: total, peak, avg, flood_days."""
    global _rain_cache
    if city_lower in _rain_cache:
        return _rain_cache[city_lower]

    try:
        rain_path = os.path.join(BASE_DIR, "data", "raw", city_lower,
                                 f"{city_lower}_hourly_rain_2019-01-01_to_2024-01-01.csv")
        if not os.path.exists(rain_path):
            return None
        df = pd.read_csv(rain_path)
        # Find rain column
        rain_col = next((c for c in df.columns if 'rain' in c.lower() or 'precip' in c.lower()), df.columns[-1])
        rain = df[rain_col].dropna()
        stats = {
            "total_mm": round(float(rain.sum()), 1),
            "peak_hourly_mm": round(float(rain.max()), 1),
            "avg_hourly_mm": round(float(rain.mean()), 3),
            "hours_above_10mm": int((rain > 10).sum()),
            "years": 5
        }
        _rain_cache[city_lower] = stats
        return stats
    except Exception as e:
        print(f"Rain stats failed for {city_lower}: {e}")
        return None


def get_flood_inventory_count(city_lower):
    """Count historical flood events from inventory."""
    load_historical_data()
    if _flood_inventory is None or _flood_inventory.empty:
        return 0
    try:
        city_keywords = {
            "mumbai": ["mumbai", "thane", "maharashtra"],
            "bengaluru": ["bengaluru", "bangalore", "karnataka"],
            "chennai": ["chennai", "tamil nadu", "kancheepuram"],
            "pune": ["pune", "maharashtra"]
        }
        keywords = city_keywords.get(city_lower, [city_lower])
        dist_col = next((c for c in _flood_inventory.columns if 'district' in c.lower()), None)
        if dist_col:
            mask = _flood_inventory[dist_col].astype(str).str.lower()
            hits = _flood_inventory[mask.apply(lambda x: any(k in x for k in keywords))]
            return len(hits)
    except Exception:
        pass
    return 0


# ── Image Analysis ─────────────────────────────────────────────────────────────

def analyze_image_pixels(img_array_norm):
    """Extract pixel-level statistics from the normalized image array (0-1)."""
    arr = img_array_norm[0]  # (128, 128, 3)
    brightness = float(np.mean(arr))
    dark_ratio = float(np.mean(arr < 0.2))       # dark = potential water
    bright_ratio = float(np.mean(arr > 0.8))     # bright = dry land / urban
    texture_var = float(np.var(arr))
    blue_dominance = float(np.mean(arr[:, :, 2]) - np.mean(arr[:, :, 0]))  # blue - red
    return {
        "brightness": round(brightness, 3),
        "dark_pixel_ratio": round(dark_ratio * 100, 1),
        "bright_pixel_ratio": round(bright_ratio * 100, 1),
        "texture_variance": round(texture_var, 4),
        "blue_dominance": round(blue_dominance, 3),
    }


# ── XAI Insight Generation ─────────────────────────────────────────────────────

def generate_xai_insight(city, flood_pct, gradcam_present, pixel_stats, flood_mask_arr=None):
    load_historical_data()
    city_lower = (city or "unknown").lower()
    now = datetime.now()

    city_context = {
        "mumbai": {
            "events": "2005 (944mm/24h), 2017, 2019, 2021, 2023",
            "vulnerability": "Low-lying coastal zones, Mithi River basin, inadequate drainage",
            "pattern": "Monsoon-induced urban waterlogging",
            "state": "Maharashtra",
            "avg_flood_pct": 35.0
        },
        "bengaluru": {
            "events": "2022 major flooding, recurring lake overflow 2017–2023",
            "vulnerability": "Encroached lake beds, blocked stormwater drains, rapid urbanization",
            "pattern": "Topographic sinks + blocked drainage",
            "state": "Karnataka",
            "avg_flood_pct": 22.0
        },
        "chennai": {
            "events": "2015 catastrophic (1000+ casualties), 2021 cyclone Nivar, 2023",
            "vulnerability": "Flat coastal terrain, Adyar/Cooum river overflow, cyclone exposure",
            "pattern": "Northeast monsoon + cyclonic depression convergence",
            "state": "Tamil Nadu",
            "avg_flood_pct": 40.0
        },
        "pune": {
            "events": "2019 Mutha River overflow, 2021, recurring monsoon floods",
            "vulnerability": "Steep terrain runoff into flat urban basins",
            "pattern": "Flash flood accumulation at elevation transitions",
            "state": "Maharashtra",
            "avg_flood_pct": 18.0
        }
    }

    ctx = city_context.get(city_lower, {
        "events": "Multiple documented events",
        "vulnerability": "General urban flood risk",
        "pattern": "Rainfall + drainage mismatch",
        "state": "India",
        "avg_flood_pct": 25.0
    })

    # Historical comparison
    avg = ctx["avg_flood_pct"]
    delta = flood_pct - avg
    comparison = (f"**{delta:+.1f}% vs historical average** ({avg:.0f}%) — "
                  f"{'ABOVE' if delta > 0 else 'BELOW'} typical flood signature for this region.")

    # Pixel analysis interpretation
    pixel_insight = ""
    if pixel_stats:
        dp = pixel_stats["dark_pixel_ratio"]
        bd = pixel_stats["blue_dominance"]
        tv = pixel_stats["texture_variance"]
        if dp > 30:
            pixel_insight = f"Dark pixel ratio is **{dp:.1f}%** — high proportion of low-reflectance areas consistent with standing water or saturated soil. "
        elif dp > 15:
            pixel_insight = f"Dark pixel ratio is **{dp:.1f}%** — moderate water presence detected in SAR backscatter. "
        else:
            pixel_insight = f"Dark pixel ratio is **{dp:.1f}%** — low water presence, terrain appears mostly dry. "

        if bd > 0.05:
            pixel_insight += f"Blue-channel dominance ({bd:.3f}) suggests spectral water signature. "
        if tv < 0.02:
            pixel_insight += "Low texture variance indicates smooth surface — consistent with water body or flooded plain. "

    # Rainfall context
    rain_stats = get_city_rain_stats(city_lower)
    rain_insight = ""
    if rain_stats:
        rain_insight = (f"Historical rainfall data (2019–2024): peak **{rain_stats['peak_hourly_mm']} mm/hr**, "
                        f"**{rain_stats['hours_above_10mm']} hours** of heavy rainfall (>10mm/hr) recorded. ")

    # Flood inventory
    inv_count = get_flood_inventory_count(city_lower)
    inv_insight = f"India Flood Inventory: **{inv_count} documented flood events** in {ctx['state']}. " if inv_count > 0 else ""

    # Target date
    date_insight = ""
    if _target_dates and city_lower in _target_dates:
        date_insight = f"SAR capture date: **{_target_dates[city_lower]}**. "

    # GradCAM interpretation
    gradcam_insight = ""
    if gradcam_present:
        gradcam_insight = ("**GradCAM Activation:** Red zones in the heatmap indicate regions where the CNN "
                           "detected strongest flood signatures — typically flat low-lying areas with high "
                           "backscatter anomaly. Blue zones are stable terrain with no flood activation. ")

    # Seasonal context
    month = now.month
    season = "Northeast Monsoon" if month in [10, 11, 12] else ("Southwest Monsoon" if month in [6, 7, 8, 9] else "Dry Season")
    seasonal = f"Current season: **{season}** (Month {month}). "

    # Assemble full insight
    insight = f"**Live Analysis — {city_lower.upper()} ({now.strftime('%d %b %Y, %H:%M')}):**\\n\\n"
    insight += f"{comparison}\\n\\n"
    insight += f"**Pixel Analysis:** {pixel_insight}\\n\\n"
    if gradcam_insight:
        insight += f"{gradcam_insight}\\n\\n"
    insight += f"**Historical Context:** Known events: {ctx['events']}. Vulnerability: {ctx['vulnerability']}. Pattern: {ctx['pattern']}.\\n\\n"
    if rain_insight:
        insight += f"**Rainfall Record:** {rain_insight}\\n\\n"
    if inv_insight:
        insight += f"**Inventory:** {inv_insight}"
    if date_insight:
        insight += date_insight
    insight += f"\\n\\n**Seasonal:** {seasonal}"

    return insight


# ── GradCAM ────────────────────────────────────────────────────────────────────

def _heatmap_to_b64(heatmap):
    heatmap = np.maximum(heatmap, 0)
    if heatmap.max() > 0:
        heatmap /= heatmap.max()
    hm_img = Image.fromarray((heatmap * 255).astype(np.uint8)).resize((128, 128), Image.BILINEAR)
    hm = np.array(hm_img).astype(np.float32) / 255.0
    r = np.clip(1.5 - np.abs(hm * 4.0 - 3.0), 0, 1)
    g = np.clip(1.5 - np.abs(hm * 4.0 - 2.0), 0, 1)
    b = np.clip(1.5 - np.abs(hm * 4.0 - 1.0), 0, 1)
    alpha = np.clip(hm * 210 + 40, 0, 240).astype(np.uint8)
    rgba = np.stack([(r*255).astype(np.uint8), (g*255).astype(np.uint8),
                     (b*255).astype(np.uint8), alpha], axis=-1)
    buf = BytesIO()
    Image.fromarray(rgba, "RGBA").save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("utf-8")


def compute_gradcam(model, img_array):
    try:
        if tf is None:
            return None
        last_idx = max(i for i, l in enumerate(model.layers) if "conv2d" in l.name)
        last_conv = model.layers[last_idx]

        try:
            grad_model = tf.keras.models.Model(
                inputs=model.inputs, outputs=[last_conv.output, model.output])
            img_t = tf.cast(img_array, tf.float32)
            with tf.GradientTape() as tape:
                conv_out, preds = grad_model(img_t)
                loss = tf.reduce_mean(preds)
            grads = tape.gradient(loss, conv_out)
        except Exception:
            # Sequential fallback
            inp = tf.keras.Input(shape=(128, 128, 3))
            x = inp
            for layer in model.layers[:last_idx + 1]:
                x = layer(x)
            sub = tf.keras.Model(inputs=inp, outputs=x)
            img_t = tf.cast(img_array, tf.float32)
            with tf.GradientTape() as tape:
                co = sub(img_t)
                tape.watch(co)
                x2 = co
                for layer in model.layers[last_idx + 1:]:
                    x2 = layer(x2)
                loss = tf.reduce_mean(x2)
            grads = tape.gradient(loss, co)
            conv_out = co

        if grads is None:
            return None
        pooled = tf.reduce_mean(grads, axis=(0, 1, 2)).numpy()
        heatmap = np.dot(conv_out[0].numpy(), pooled)
        return _heatmap_to_b64(heatmap)
    except Exception as e:
        print(f"GradCAM failed: {e}")
        return None


# ── Image Loading ──────────────────────────────────────────────────────────────

def load_image(image_url=None, image_base64=None):
    if image_base64:
        return Image.open(BytesIO(base64.b64decode(image_base64))).convert("RGB")
    if image_url and image_url.startswith("http"):
        r = req_lib.get(image_url, timeout=15)
        r.raise_for_status()
        return Image.open(BytesIO(r.content)).convert("RGB")
    path = image_url if os.path.isabs(image_url) else os.path.join(BASE_DIR, image_url)
    return Image.open(path).convert("RGB")


# ── API ────────────────────────────────────────────────────────────────────────

class VisionRequest(BaseModel):
    image_url: str = None
    image_base64: str = None
    city: str = None


@router.post("/vision")
def analyze_satellite_feed(req: VisionRequest):
    try:
        model = get_model()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    if not req.image_url and not req.image_base64:
        raise HTTPException(status_code=400, detail="Provide image_url or image_base64")

    try:
        image = load_image(req.image_url, req.image_base64)
        image_resized = image.resize((128, 128))
        x = np.expand_dims(np.array(image_resized, dtype=np.float32) / 255.0, axis=0)

        pred = model.predict(x, verbose=0)
        pred_sq = np.squeeze(pred)
        gradcam_b64 = compute_gradcam(model, x)
        pixel_stats = analyze_image_pixels(x)

        if pred_sq.ndim == 2:
            flood_mask = (pred_sq > 0.5).astype(np.uint8)
            flood_pct = float(np.mean(flood_mask) * 100)
            flood_state = "FLOODED" if flood_pct > 10 else "SAFE"
        else:
            flood_prob = float(pred_sq if pred_sq.ndim == 0 else pred_sq[0])
            flood_pct = flood_prob * 100
            flood_state = "FLOODED" if flood_prob > 0.5 else "SAFE"

        xai_insight = generate_xai_insight(
            req.city, flood_pct, gradcam_b64 is not None, pixel_stats)

        return {
            "status": "OK",
            "mode": "segmentation" if pred_sq.ndim == 2 else "classification",
            "flood_percentage": round(flood_pct, 2),
            "flood_state": flood_state,
            "gradcam": gradcam_b64,
            "pixel_stats": pixel_stats,
            "xai_insight": xai_insight,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
