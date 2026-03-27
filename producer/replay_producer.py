import os
import time
import shutil
import random
from datetime import datetime

INPUT_FOLDER   = "data/input"
STREAM_FOLDER  = "data/stream"
ARCHIVE_FOLDER = "data/archived"

INTERVAL_SECONDS = 1  # 1 image per second


def ensure_folders():
    os.makedirs(STREAM_FOLDER, exist_ok=True)
    os.makedirs(ARCHIVE_FOLDER, exist_ok=True)


def get_images():
    return [f for f in os.listdir(INPUT_FOLDER)
            if f.lower().endswith((".jpg", ".jpeg", ".png"))]


def replay():
    print("Starting replay producer...")
    images = get_images()

    if not images:
        print("No images found in input folder.")
        return

    # Shuffle so every run processes images in a different order
    random.shuffle(images)
    print(f"Loaded {len(images)} images in randomised order.")

    for img_name in images:
        input_path = os.path.join(INPUT_FOLDER, img_name)

        # Add timestamp to filename
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        new_name  = f"{timestamp}_{img_name}"

        stream_path = os.path.join(STREAM_FOLDER, new_name)

        # Copy to stream folder
        shutil.copy2(input_path, stream_path)

        # Print confirmation that image is sent (with timestamp)
        print(f"Sent image: {new_name} at {timestamp}")

        # Copy raw image to archive for safekeeping
        archive_path = os.path.join(ARCHIVE_FOLDER, img_name)
        shutil.copy2(input_path, archive_path)

        # Wait before sending next image
        time.sleep(INTERVAL_SECONDS)

    print("Replay finished.")


if __name__ == "__main__":
    ensure_folders()
    replay()