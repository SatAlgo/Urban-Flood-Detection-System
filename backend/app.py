from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from routes import predict, plots, gee, live, metrics, alerts, agent, simulate
import uvicorn

# Vision is optional — TensorFlow may not be installed
try:
    from routes import vision
    VISION_OK = True
except Exception as e:
    print(f"[startup] Vision module skipped: {e}")
    VISION_OK = False

app = FastAPI(
    title="AquaAlert — Urban Flood Detection API",
    description="Real-time flood risk intelligence using XGBoost, LSTM, and ResNet50 SAR vision.",
    version="2.0.0"
)

# CORS — allow localhost dev + any deployed frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(predict.router, prefix="/api/v1")
app.include_router(plots.router,   prefix="/api/v1")
app.include_router(gee.router,     prefix="/api/v1")
app.include_router(live.router,    prefix="/api/v1")
app.include_router(metrics.router, prefix="/api/v1")
app.include_router(alerts.router,  prefix="/api/v1")
app.include_router(agent.router,   prefix="/api/v1")
app.include_router(simulate.router, prefix="/api/v1")

if VISION_OK:
    app.include_router(vision.router, prefix="/api/v1")
else:
    # Stub vision endpoints so frontend doesn't get 404
    from fastapi import APIRouter
    stub = APIRouter()

    @stub.post("/vision")
    def vision_stub():
        return JSONResponse({"status": "ERROR", "message": "Vision module unavailable — TensorFlow not installed on this server."}, status_code=503)

    @stub.post("/trigger-gee")
    def gee_stub():
        return {"status": "SKIPPED", "message": "GEE sync not available without TensorFlow."}

    app.include_router(stub, prefix="/api/v1")

@app.get("/")
def health_check():
    return {
        "status": "ONLINE",
        "version": "2.0.0",
        "vision": VISION_OK,
        "description": "AquaAlert Flood Risk API — Port 8001"
    }

@app.get("/api/v1/health")
def api_health():
    return {"status": "ONLINE", "vision_module": VISION_OK}

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8001, reload=True)
