from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
import numpy as np
import os

router = APIRouter()

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
XGB_PATH  = os.path.join(BASE_DIR, "models", "fusion", "xgboost_decision_layer.json")
LSTM_PATH = os.path.join(BASE_DIR, "models", "temporal", "pune_lstm_v1.keras")

xgb_model  = None
lstm_model = None

try:
    import xgboost as xgb
    xgb_model = xgb.XGBClassifier()
    xgb_model.load_model(XGB_PATH)
    print(f"[predict] XGBoost fusion loaded. Features: {list(xgb_model.feature_names_in_)}")
except Exception as e:
    print(f"[predict] XGBoost load failed: {e}")

try:
    from tensorflow.keras.models import load_model
    lstm_model = load_model(LSTM_PATH)
    print(f"[predict] LSTM loaded. Output: {lstm_model.output_shape}")
except Exception as e:
    print(f"[predict] LSTM load failed: {e}")


class PredictionRequest(BaseModel):
    rainfall_72h: List[float] = None
    forecast_24h: float = 0.0
    elevation_m: float = None
    drain_distance_m: float = None
    # Legacy fields
    rainfall: float = None
    elevation: float = None
    river_discharge: float = None


@router.post("/predict")
def predict_flood(req: PredictionRequest):
    if xgb_model is None:
        return {
            "algorithm": "XGBoost Fusion",
            "prediction_status": "API OFFLINE",
            "flood_probability": 0.0,
            "lstm_flood_probability": 0.0,
            "recommended_action": "Backend model not loaded",
            "shap_values": [],
        }

    # Extract inputs
    if req.rainfall_72h is not None:
        rain_seq = np.array(req.rainfall_72h, dtype=np.float32)
        elevation = float(req.elevation_m or 500)
        drain_dist = float(req.drain_distance_m or 600)
        print(f"[predict] Input: elevate={elevation}, drain={drain_dist}, rain_72h_sum={np.sum(rain_seq)}, forecast={req.forecast_24h}")
    else:
        total = float(req.rainfall or 145)
        rain_seq = np.full(72, total / 72, dtype=np.float32)
        elevation = float(req.elevation or 500)
        drain_dist = float(req.river_discharge or 600)

    # Phase 1: LSTM temporal probability
    lstm_prob = 0.05
    if lstm_model is not None:
        try:
            # CRITICAL FIX: The LSTM expects scaled values between 0 and 1, just like the MinMaxScaler during training. 
            # We assume a global max hourly rainfall of ~50mm for mapping.
            rain_scaled = np.clip(rain_seq / 50.0, 0.0, 1.0)
            rain_input = rain_scaled.reshape(1, 72, 1)
            lstm_prob = float(lstm_model.predict(rain_input, verbose=0)[0][0])
        except Exception as e:
            print(f"LSTM inference failed: {e}")
            lstm_prob = float(np.sum(rain_seq) / 800)  # fallback heuristic

    # Phase 2: XGBoost fusion decision
    fusion_input = np.array([[lstm_prob, elevation, drain_dist]])
    try:
        pred_class = int(xgb_model.predict(fusion_input)[0])
        proba = xgb_model.predict_proba(fusion_input)[0]
        # 3-class: 0=LOW, 1=MEDIUM, 2=HIGH
        if len(proba) == 3:
            probability = float(proba[1] * 50 + proba[2] * 100)  # weighted score
        else:
            probability = float(proba[-1] * 100)
    except Exception as e:
        print(f"XGBoost fusion failed: {e}")
        pred_class = 1 if lstm_prob > 0.5 else 0
        probability = lstm_prob * 100

    # 🚨 CRITICAL SAFETY OVERRIDE: Elevation-Aware Extreme Rainfall Heuristic
    # For early warning, we escalate risk based on rainfall intensity and regional vulnerability.
    total_72h = float(np.sum(rain_seq))
    
    # Scale thresholds based on elevation (Lower elevation = Higher vulnerability)
    # Reference: 100m elevation. Below this, we become more sensitive.
    # Scale thresholds based on elevation (Lower elevation = Higher vulnerability)
    # Reference: 100m elevation. Below this, we become more sensitive.
    vulnerability_factor = 1.0
    if elevation < 50: vulnerability_factor = 1.5
    elif elevation < 200: vulnerability_factor = 1.2
    
    high_threshold = 100 / vulnerability_factor      # e.g. ~66mm for Mumbai
    moderate_threshold = 50 / vulnerability_factor   # e.g. ~33mm for Mumbai
    
    total_72h_high = 300 / vulnerability_factor
    total_72h_mod = 150 / vulnerability_factor

    if req.forecast_24h > high_threshold or total_72h > total_72h_high:
        pred_class = 2
        probability = max(probability, 92.5)
    elif req.forecast_24h > moderate_threshold or total_72h > total_72h_mod:
        if pred_class < 1:
            pred_class = 1
            probability = max(probability, 65.0)

    # Status label
    risk_map = {0: "LOW RISK — SAFE", 1: "MODERATE RISK — MONITOR", 2: "HIGH RISK — DANGER"}
    status = risk_map.get(pred_class, "MODERATE RISK — MONITOR")

    # XAI: feature importances as SHAP proxy
    shap_values = []
    try:
        fi = xgb_model.feature_importances_
        labels = ["Temporal Risk Score", "Elevation", "Drain Distance"]
        total = float(np.sum(fi)) or 1.0
        shap_values = sorted([
            {"feature": labels[i], "value": round(float(fi[i]), 4),
             "pct": round(float(fi[i]) / total * 100, 1), "direction": "positive"}
            for i in range(len(fi))
        ], key=lambda x: x["value"], reverse=True)
    except Exception:
        pass

    return {
        "algorithm": "Predictive Fusion Pipeline",
        "prediction_status": status,
        "final_alert_level": status,
        "flood_probability": round(probability, 2),
        "lstm_flood_probability": round(lstm_prob * 100, 2),
        "recommended_action": "Evacuate immediately" if pred_class == 2 else ("Monitor closely" if pred_class == 1 else "No action needed"),
        "shap_values": shap_values,
    }
