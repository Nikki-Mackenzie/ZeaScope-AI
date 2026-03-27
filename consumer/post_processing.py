# consumer/post_processing.py
import cv2
import os
import json
from datetime import datetime

OUTPUT_IMAGES = "outputs/images"
OUTPUT_LOGS = "outputs/logs"

os.makedirs(OUTPUT_IMAGES, exist_ok=True)
os.makedirs(OUTPUT_LOGS, exist_ok=True)

# Define class colors
CLASS_COLORS = {
    "corn_rust": (0, 0, 255),      # Red
    "leaf_blight": (0, 165, 255),  # Orange
    "leaf_spot": (0, 255, 255),    # Yellow
    "healthy": (0, 255, 0)         # Green
}

def process_image(model, image_path):
    """
    Runs detection on a single image using YOLO model,
    draws bounding boxes with colors, labels with confidence,
    and saves output image and log.
    
    Returns a dictionary suitable for logging.
    """
    # Load image
    img = cv2.imread(image_path)
    if img is None:
        print(f"Failed to load image: {image_path}")
        return None

    height, width = img.shape[:2]

    # Dynamic scaling based on image size
    scale = max(1, min(width, height) / 640)  # baseline trained on 640px images
    font_scale = 0.5 * scale
    thickness = max(1, int(2 * scale))

    # Run detection
    results = model(image_path)  # YOLO returns list
    result = results[0]          # take first result

    detections = []

    for i, box in enumerate(result.boxes.xyxy.tolist()):  # [[x1,y1,x2,y2], ...]
        conf = float(result.boxes.conf[i])
        cls_idx = int(result.boxes.cls[i])
        cls_name = result.names[cls_idx]

        x1, y1, x2, y2 = map(int, box)

        # Select color
        color = CLASS_COLORS.get(cls_name, (255, 255, 255))  # default white

        # Draw bounding box
        cv2.rectangle(img, (x1, y1), (x2, y2), color, thickness)

        # Ensure label is inside image
        label = f"{cls_name}: {conf:.2f}"
        y_label = max(y1 - 10, 10)

        cv2.putText(img, label, (x1, y_label),
                    cv2.FONT_HERSHEY_SIMPLEX, font_scale, color, thickness)

        # Save detection info
        detections.append({
            "class": cls_name,
            "confidence": conf,
            "bbox": [x1, y1, x2, y2]
        })

    # Save annotated image
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = f"{timestamp}_{os.path.basename(image_path)}"
    output_path = os.path.join(OUTPUT_IMAGES, filename)
    cv2.imwrite(output_path, img)

    # Save JSON log
    log_data = {
        "timestamp": timestamp,
        "image": filename,
        "detections": detections
    }

    log_file = os.path.join(OUTPUT_LOGS, f"{timestamp}_log.json")
    with open(log_file, "w") as f:
        json.dump(log_data, f, indent=2)

    return log_data