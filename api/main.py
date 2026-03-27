# api/main.py

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import subprocess
import sys
import os
import json
from pathlib import Path

from api.auth import (
    verify_token,
    require_operator,
    authenticate_user,
    create_token,
)

app = FastAPI(title="ZeaScope AI — Maize Disease Detection API")

# ─── CORS ─────────────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Paths ────────────────────────────────────────────────────────────────────

PROJECT_ROOT         = Path(__file__).parent.parent
OUTPUT_FOLDER        = PROJECT_ROOT / "outputs/images"
LOG_FOLDER           = PROJECT_ROOT / "outputs/logs"
PRODUCER_MODULE      = "producer.replay_producer"
CONSUMER_MODULE      = "consumer.image_consumer"
SUPPORTED_EXTENSIONS = [".jpg", ".jpeg", ".png"]

# ─── Process Tracking ─────────────────────────────────────────────────────────

producer_process = None
consumer_process = None

# ─── Schemas ──────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email:    str
    password: str

# ─── Public Endpoints ─────────────────────────────────────────────────────────

@app.get("/")
def home():
    return {"message": "ZeaScope AI API running"}


@app.post("/auth/login")
def login(body: LoginRequest):
    user = authenticate_user(body.email, body.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_token(
        email=body.email,
        role=user["role"],
        name=user["name"],
    )
    return {
        "access_token": token,
        "token_type":   "bearer",
        "role":         user["role"],
        "name":         user["name"],
    }


@app.get("/auth/me")
def get_me(user: dict = Depends(verify_token)):
    return user

# ─── Protected Endpoints ──────────────────────────────────────────────────────

@app.post("/start_producer")
def start_producer(user: dict = Depends(require_operator)):
    global producer_process
    if producer_process is None or producer_process.poll() is not None:
        producer_process = subprocess.Popen([sys.executable, "-m", PRODUCER_MODULE])
        return {"status": "Producer started", "started_by": user["name"]}
    return {"status": "Producer already running"}


@app.post("/start_consumer")
def start_consumer(user: dict = Depends(require_operator)):
    global consumer_process
    if consumer_process is None or consumer_process.poll() is not None:
        consumer_process = subprocess.Popen([sys.executable, "-m", CONSUMER_MODULE])
        return {"status": "Consumer started", "started_by": user["name"]}
    return {"status": "Consumer already running"}


@app.post("/stop_system")
def stop_system(user: dict = Depends(require_operator)):
    global producer_process, consumer_process
    if producer_process and producer_process.poll() is None:
        producer_process.terminate()
    if consumer_process and consumer_process.poll() is None:
        consumer_process.terminate()
    return {"status": "System stopped", "stopped_by": user["name"]}


@app.get("/latest_image")
def latest_image(user: dict = Depends(verify_token)):
    if not OUTPUT_FOLDER.exists():
        raise HTTPException(status_code=404, detail="Output folder not found")
    files = [
        f for f in OUTPUT_FOLDER.iterdir()
        if f.suffix.lower() in SUPPORTED_EXTENSIONS
    ]
    if not files:
        raise HTTPException(status_code=404, detail="No images yet")
    return FileResponse(max(files, key=os.path.getctime))


@app.get("/latest_image_view")
def latest_image_view(token: str, filename: str = None):
    from api.auth import verify_token_string
    user = verify_token_string(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid token")
    if not OUTPUT_FOLDER.exists():
        raise HTTPException(status_code=404, detail="Output folder not found")

    # If a specific filename is requested serve that file
    if filename:
        specific_path = OUTPUT_FOLDER / filename
        if specific_path.exists():
            return FileResponse(specific_path)

    # Fallback to latest
    files = [
        f for f in OUTPUT_FOLDER.iterdir()
        if f.suffix.lower() in SUPPORTED_EXTENSIONS
    ]
    if not files:
        raise HTTPException(status_code=404, detail="No images yet")
    return FileResponse(max(files, key=os.path.getctime))

@app.get("/latest_detection")
def latest_detection(user: dict = Depends(verify_token)):
    if not LOG_FOLDER.exists():
        return {"error": "Log folder not found"}

    # Find the latest individual log file
    log_files = [
        f for f in LOG_FOLDER.glob("*.json")
        if f.name != "detections.json"
    ]
    if not log_files:
        return {"error": "No logs found"}

    latest_log = max(log_files, key=os.path.getctime)

    with open(latest_log, "r") as f:
        log_data = json.load(f)

    # Derive image path directly from the log
    # post_processing.py saves the annotated image filename in the log
    image_filename = log_data.get("image")

    if not image_filename:
        return {"error": "Log missing image reference"}

    image_path = OUTPUT_FOLDER / image_filename

    # Fallback to latest image if the specific file is missing
    if not image_path.exists():
        files = [
            f for f in OUTPUT_FOLDER.iterdir()
            if f.suffix.lower() in SUPPORTED_EXTENSIONS
        ]
        if not files:
            return {"error": "No processed images yet"}
        image_path = max(files, key=os.path.getctime)
        image_filename = image_path.name

    return JSONResponse({
        "timestamp":      log_data.get("timestamp"),
        "image_filename": image_filename,
        "image_url":      "http://127.0.0.1:8000/latest_image",
        "detections":     log_data.get("detections", []),
    })


@app.get("/status")
def system_status(user: dict = Depends(verify_token)):
    processed_images = 0
    if OUTPUT_FOLDER.exists():
        processed_images = len([
            f for f in OUTPUT_FOLDER.iterdir()
            if f.suffix.lower() in SUPPORTED_EXTENSIONS
        ])
    return {
        "producer_running": producer_process is not None and producer_process.poll() is None,
        "consumer_running": consumer_process is not None and consumer_process.poll() is None,
        "processed_images": processed_images,
    }
