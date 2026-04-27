# -*- coding: utf-8 -*-
from fastapi import APIRouter
from pydantic import BaseModel
from .live import get_live_data, CITIES
from .predict import predict_flood, PredictionRequest
import os
import re
from typing import List, Dict, Optional
from dotenv import load_dotenv

load_dotenv()
router = APIRouter()

API_KEY = os.getenv("GEMINI_API_KEY")
CONFIG_MODEL = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
TARGET_MODEL = None
IS_LLM_ACTIVE = False

print("\n" + "="*60)
print("[AQUA-AI] PERFORMING AGENTIC HANDSHAKE")

if API_KEY and API_KEY != "YOUR_KEY_HERE":
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=API_KEY)

        # Test connection
        try:
            resp = client.models.generate_content(
                model=CONFIG_MODEL,
                contents="ping"
            )
            TARGET_MODEL = CONFIG_MODEL
            IS_LLM_ACTIVE = True
            print(f"[AQUA-AI] LLM ACTIVE: {TARGET_MODEL}")
        except Exception as e:
            print(f"[AQUA-AI] Model test failed: {e}")

    except Exception as e:
        print(f"[AQUA-AI] Init error: {e}")
else:
    print("[AQUA-AI] No API key — Safe Analytical Mode active.")

if not IS_LLM_ACTIVE:
    print("[AQUA-AI] FALLBACK SAFE MODE ACTIVE")
print("="*60 + "\n")


class ChatRequest(BaseModel):
    message: str
    history: List[Dict[str, str]] = []
    city: str = "mumbai"
    context_city: Optional[str] = None


class FloodAnalyticsTools:
    @staticmethod
    def get_risk_data(city: str, date: Optional[str] = None):
        try:
            city = city.lower().strip()
            if city not in CITIES:
                city = "mumbai"
            weather = get_live_data(city, sim_date=date)
            req = PredictionRequest(
                rainfall_72h=weather["rainfall_72h"],
                forecast_24h=weather["total_24h_forecast"],
                elevation_m=weather["elevation_m"],
                drain_distance_m=weather["drain_distance_m"]
            )
            prediction = predict_flood(req)
            return {
                "status": "SUCCESS", "city": city.upper(), "date": date or "LIVE",
                "telemetry": {
                    "rain_72h_mm": weather["total_72h_rain"],
                    "forecast_24h_mm": weather["total_24h_forecast"],
                    "elevation_msl": weather["elevation_m"],
                    "drain_dist_m": weather["drain_distance_m"],
                },
                "model_output": {
                    "risk_probability": prediction["flood_probability"],
                    "alert_level": prediction["final_alert_level"],
                    "recommendation": prediction["recommended_action"]
                }
            }
        except Exception as e:
            return {"status": "ERROR", "message": str(e)}


def _safe_mode_reply(msg: str, city: str) -> dict:
    """Rule-based fallback when LLM is unavailable."""
    msg_lower = msg.lower()
    for c in CITIES.keys():
        if c in msg_lower:
            city = c

    target_date = None
    date_match = re.search(r'(\d{4}-\d{2}-\d{2})', msg_lower)
    if date_match:
        target_date = date_match.group(1)

    if not any(k in msg_lower for k in ["flood", "rain", "risk", "status", "alert", "hi", "hello", "help"]):
        return {"reply": "I am AquaAlert AI. Ask me about flood risk, rainfall, or city status.", "is_llm": False}

    data = FloodAnalyticsTools.get_risk_data(city, date=target_date)
    p = data.get("model_output", {})
    t = data.get("telemetry", {})
    reply = (
        f"**AquaAlert Analysis — {city.upper()}**\n\n"
        f"- Flood Risk: **{p.get('risk_probability', 0):.1f}%**\n"
        f"- Status: **{p.get('alert_level', 'UNKNOWN')}**\n"
        f"- 72h Rainfall: {t.get('rain_72h_mm', '—')} mm\n"
        f"- 24h Forecast: {t.get('forecast_24h_mm', '—')} mm\n"
        f"- Elevation: {t.get('elevation_msl', '—')} m MSL\n\n"
        f"*Recommendation: {p.get('recommendation', 'No action needed')}*"
    )
    return {"reply": reply, "city": city, "is_llm": False}


@router.post("/chat")
def agentic_assistant(req: ChatRequest):
    try:
        if not IS_LLM_ACTIVE:
            return _safe_mode_reply(req.message, req.city or "mumbai")

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=API_KEY)

        SYSTEM = (
            "You are AquaAlert AI, a flood risk intelligence assistant. "
            "Answer questions about flood risk, rainfall, and city safety for Indian cities. "
            "Be concise and technical. Stay strictly within disaster/flood analytics."
        )

        # Build history
        contents = []
        for h in req.history[-6:]:  # last 6 messages for context
            role = "user" if h["role"] == "user" else "model"
            contents.append(types.Content(role=role, parts=[types.Part(text=h["text"])]))
        contents.append(types.Content(role="user", parts=[types.Part(text=req.message)]))

        response = client.models.generate_content(
            model=TARGET_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(system_instruction=SYSTEM)
        )

        detected_city = req.context_city
        for c in CITIES.keys():
            if c in req.message.lower():
                detected_city = c

        return {"reply": response.text, "city": detected_city, "is_llm": True}

    except Exception as e:
        print(f"[Agent] Error: {e}")
        return _safe_mode_reply(req.message, req.city or "mumbai")
