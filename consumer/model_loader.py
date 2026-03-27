# consumer/model_loader.py
from ultralytics import YOLO
import os

MODEL_PATH = os.path.join("models", "best.pt")

# Load the model **once** at import time
print(f"Loading YOLO model from {MODEL_PATH}...")
model = YOLO(MODEL_PATH)
print("Model loaded successfully.")

def get_model():
    """Return the already loaded model"""
    return model

