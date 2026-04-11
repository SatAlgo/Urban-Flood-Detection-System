from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import predict, vision, plots, gee, live, metrics
from routes import alerts, agent
import uvicorn

app = FastAPI(
    title="Urban Flood Detection System API",
    description="AI powered real-time disaster tracking utilizing XGBoost, LSTM, and NASA CNN Vision.",
    version="1.0.0"
)

# Securing the frontend bridge
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Binding the functional sub-routes dynamically
app.include_router(predict.router, prefix="/api/v1")
app.include_router(vision.router, prefix="/api/v1")
app.include_router(plots.router, prefix="/api/v1")
app.include_router(gee.router, prefix="/api/v1")
app.include_router(live.router, prefix="/api/v1")
app.include_router(metrics.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(agent.router, prefix="/api/v1")
@app.get("/")
def health_check():
    return {
        "status": "Secure Database Active",
        "description": "Urban Flood AI Engine Listening on Port 8001"
    }

if __name__ == "__main__":
    # Natively supports concurrent asyncio loading for instant ML responses
    uvicorn.run("app:app", host="0.0.0.0", port=8001, reload=False)
