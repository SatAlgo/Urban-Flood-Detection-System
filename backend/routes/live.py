import requests
from fastapi import APIRouter, HTTPException
import datetime

router = APIRouter()

CITIES = {
    "pune": {"lat": 18.5204, "lon": 73.8567, "elevation": 560, "drain": 600},
    "mumbai": {"lat": 19.0760, "lon": 72.8777, "elevation": 14, "drain": 250},
    "bengaluru": {"lat": 12.9716, "lon": 77.5946, "elevation": 920, "drain": 850},
    "chennai": {"lat": 13.0827, "lon": 80.2707, "elevation": 6, "drain": 180}
}

@router.get("/live/{city}")
def get_live_data(city: str, sim_date: str = None):
    city = city.lower()
    if city not in CITIES:
        city = "pune"
        
    cfg = CITIES[city]
    
    # Simulation Logic: Center the window on the target date to show transition
    if sim_date:
        dt_sim = datetime.datetime.strptime(sim_date, "%Y-%m-%d")
        # Fetch 5 days centered on sim_date
        start_date = (dt_sim - datetime.timedelta(days=3)).strftime("%Y-%m-%d")
        end_date = (dt_sim + datetime.timedelta(days=1)).strftime("%Y-%m-%d")
        
        url = "https://archive-api.open-meteo.com/v1/archive"
        params = {
            "latitude": cfg["lat"],
            "longitude": cfg["lon"],
            "start_date": start_date,
            "end_date": end_date,
            "hourly": "precipitation",
            "timezone": "Asia/Kolkata"
        }
    else:
        url = "https://api.open-meteo.com/v1/forecast"
        params = {
            "latitude": cfg["lat"],
            "longitude": cfg["lon"],
            "hourly": "precipitation",
            "past_hours": 72,
            "forecast_hours": 24,
            "timezone": "Asia/Kolkata"
        }
    
    try:
        req = requests.get(url, params=params)
        req.raise_for_status()
        data = req.json()
        
        times = data["hourly"]["time"]
        precip = data["hourly"]["precipitation"]
        
        # In simulation mode, we define "now" as sim_date at 12:00 PM
        if sim_date:
            ref_now = datetime.datetime.strptime(sim_date, "%Y-%m-%d") + datetime.timedelta(hours=12)
        else:
            ref_now = datetime.datetime.now()
            
        visual_series = []
        hist_rain = []
        forecast_rain = []
        
        for t, p in zip(times, precip):
            dt = datetime.datetime.fromisoformat(t)
            is_forecast = dt > ref_now
            
            # Fill the 72h historical block (up to ref_now)
            if not is_forecast and dt >= (ref_now - datetime.timedelta(hours=72)):
                hist_rain.append(p)
                
            # Fill the 24h forecast block (after ref_now)
            if is_forecast and dt <= (ref_now + datetime.timedelta(hours=24)):
                forecast_rain.append(p)

            visual_series.append({
                "time": dt.strftime("%a %H:00"),
                "mm": p,
                "is_forecast": is_forecast
            })
            
        return {
            "city": city,
            "elevation_m": cfg["elevation"],
            "drain_distance_m": cfg["drain"],
            "total_72h_rain": round(sum(hist_rain), 2),
            "total_24h_forecast": round(sum(forecast_rain), 2),
            "rainfall_72h": hist_rain[:72], # Ensure exactly 72 points
            "timeline": visual_series,
            "timestamp": ref_now.strftime("%Y-%m-%d %H:%M:%S")
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@router.get("/history/{city}")
def get_historical_weather(city: str, days: int = 7):
    city = city.lower()
    if city not in CITIES:
        city = "pune"
        
    cfg = CITIES[city]
    
    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": cfg["lat"],
        "longitude": cfg["lon"],
        "hourly": "precipitation",
        "past_days": days,
        "forecast_hours": 0,
        "timezone": "Asia/Kolkata"
    }
    
    try:
        req = requests.get(url, params=params)
        req.raise_for_status()
        data = req.json()
        
        return {
            "city": city,
            "hourly_precip": data["hourly"]["precipitation"],
            "hourly_time": data["hourly"]["time"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/archive/{city}")
def get_archive_records(city: str, start_date: str, end_date: str):
    """
    Fetch historical data from the Archive API (back to 1940).
    Dates should be in YYYY-MM-DD format.
    """
    city = city.lower()
    if city not in CITIES:
        raise HTTPException(status_code=404, detail="City not tracked")
        
    cfg = CITIES[city]
    # Archive API uses a different base URL
    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": cfg["lat"],
        "longitude": cfg["lon"],
        "start_date": start_date,
        "end_date": end_date,
        "hourly": "precipitation",
        "timezone": "Asia/Kolkata"
    }
    
    try:
        req = requests.get(url, params=params)
        req.raise_for_status()
        data = req.json()
        
        return {
            "city": city.upper(),
            "start": start_date,
            "end": end_date,
            "hourly_precip": data["hourly"]["precipitation"],
            "hourly_time": data["hourly"]["time"],
            "total_precipitation": round(sum(data["hourly"]["precipitation"]), 2)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Archive API Error: {str(e)}")
