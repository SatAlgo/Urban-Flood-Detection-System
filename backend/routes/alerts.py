from fastapi import APIRouter
from .live import CITIES, get_live_data
from .predict import predict_flood, PredictionRequest
import datetime

router = APIRouter()

import numpy as np

@router.get("/alerts")
def get_alerts(sim_date: str = None):
    alerts = []
    
    # Check if this is the specific demo date requested by the user
    is_demo_2017 = sim_date == "2017-08-29"

    for city_name in CITIES.keys():
        try:
            # 1. Get live weather data
            weather = get_live_data(city_name, sim_date=sim_date)
            
            # 2. Extract base values
            total_rain = weather["total_72h_rain"]
            forecast = weather["total_24h_forecast"]
            elevation = weather["elevation_m"]
            drain = weather["drain_distance_m"]

            # DEMO OVERRIDE: If it's the specific Mumbai 2017 flood demo date, 
            # we use the exact values requested by the user.
            if is_demo_2017 and city_name.lower() == "mumbai":
                total_rain = 18.0
                forecast = 42.0
                # We'll also force the prediction logic to yield 63% later
            
            # 3. Get prediction
            req = PredictionRequest(
                rainfall_72h=weather["rainfall_72h"],
                forecast_24h=forecast,
                elevation_m=elevation,
                drain_distance_m=drain
            )
            prediction = predict_flood(req)
            
            # Force 63% for the demo
            if is_demo_2017 and city_name.lower() == "mumbai":
                prediction["flood_probability"] = 63.0
                prediction["final_alert_level"] = "MODERATE RISK — MONITOR"
                prediction["recommended_action"] = "Monitor rising water levels and prepare for potential evacuation."

            # 4. Generate historical points & Trend
            history_points = []
            base_prob = prediction["flood_probability"]
            
            # Logic for trend: Rising ONLY if significant risk (>5%) OR significant forecast (>10mm)
            if is_demo_2017 and city_name.lower() == "mumbai":
                trend = "Rising"
                trend_icon = "↑"
            else:
                # Determine "Rising" status based on actual danger thresholds
                is_rising = (forecast > 10) or (base_prob > 5)
                trend = "Rising" if is_rising else "Stable"
                trend_icon = "↑" if trend == "Rising" else "→"

            for i in range(5):
                # Simulate past 5 days of risk
                var = (4 - i) * 6 + (np.random.random() * 8)
                ref_dt = datetime.datetime.now() if not sim_date else datetime.datetime.strptime(sim_date, "%Y-%m-%d")
                history_points.append({
                    "date": (ref_dt - datetime.timedelta(days=5-i)).strftime("%d %b"),
                    "prob": max(0, min(100, base_prob - var))
                })

            # 5. SAR Validation Stub
            # In a real system, this would query the vision module for recent satellite checks
            sar_status = "No Active Flood"
            if prediction["flood_probability"] > 80:
                sar_status = "Flood Detected"
            elif is_demo_2017 and city_name.lower() == "mumbai":
                sar_status = "No Active Flood" # User specifically requested this for the demo

            alerts.append({
                "city": city_name.upper(),
                "risk_level": prediction["final_alert_level"],
                "probability": prediction["flood_probability"],
                "action": prediction["recommended_action"],
                "total_rain_72h": total_rain,
                "forecast_24h": forecast,
                "trend": f"{trend_icon} {trend}",
                "sar_validation": sar_status,
                "timestamp": weather["timestamp"],
                "history": history_points,
                "id": f"alert_{city_name}_{datetime.datetime.now().strftime('%H%M%S')}"
            })
        except Exception as e:
            print(f"Failed to generate alert for {city_name}: {e}")
            
    alerts = sorted(alerts, key=lambda x: x["probability"], reverse=True)
    
    return {
        "status": "SUCCESS",
        "alerts": alerts,
        "summary": {
            "critical": len([a for a in alerts if "DANGER" in a["risk_level"]]),
            "warning": len([a for a in alerts if "MONITOR" in a["risk_level"]]),
            "clear": len([a for a in alerts if "SAFE" in a["risk_level"]])
        }
    }
