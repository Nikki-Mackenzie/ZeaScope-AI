# consumer/metrics_logger.py
import json
import os
from datetime import datetime

OUTPUT_LOGS = "outputs/logs"
OUTPUT_METRICS = "outputs/metrics"

os.makedirs(OUTPUT_LOGS, exist_ok=True)
os.makedirs(OUTPUT_METRICS, exist_ok=True)

DETECTIONS_JSON = os.path.join(OUTPUT_LOGS, "detections.json")
PERFORMANCE_CSV = os.path.join(OUTPUT_METRICS, "performance.csv")


def log_detection(log_data):
    """
    Logs detection to JSON file.
    Appends new detection to a list in detections.json.
    """
    if log_data is None:
        return

    # Read existing logs
    if os.path.exists(DETECTIONS_JSON):
        with open(DETECTIONS_JSON, "r") as f:
            data = json.load(f)
    else:
        data = []

    # Append new detection
    data.append(log_data)

    # Write back
    with open(DETECTIONS_JSON, "w") as f:
        json.dump(data, f, indent=4)

    # Update performance metrics (placeholder)
    update_performance(log_data)


def update_performance(log_data):
    """
    Example: calculates simple stats like number of detections per image.
    Can be extended to include mAP calculations.
    """
    num_detections = len(log_data.get("detections", []))
    timestamp = log_data["timestamp"]
    filename = log_data["image"]

    line = f"{timestamp},{filename},{num_detections}\n"

    # Append to performance CSV
    if not os.path.exists(PERFORMANCE_CSV):
        with open(PERFORMANCE_CSV, "w") as f:
            f.write("timestamp,image,num_detections\n")

    with open(PERFORMANCE_CSV, "a") as f:
        f.write(line)