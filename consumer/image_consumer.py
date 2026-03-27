from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from consumer.model_loader import get_model
from consumer.post_processing import process_image
from consumer.metrics_logger import log_detection
import os
import time

STREAM_FOLDER = "data/stream"
PROCESSED_ARCHIVE = "data/processed_archive"

os.makedirs(PROCESSED_ARCHIVE, exist_ok=True)

model = get_model()  # loaded **once** here

class StreamHandler(FileSystemEventHandler):
    def on_created(self, event):
        if event.is_directory:
            return

        if not event.src_path.lower().endswith((".jpg", ".jpeg", ".png")):
            return

        image_path = event.src_path
        print(f"New image detected: {image_path}")

        # ---- Wait until file is fully written (size stabilizes) ----
        max_retries = 10
        last_size = -1

        for _ in range(max_retries):
            if not os.path.exists(image_path):
                time.sleep(0.1)
                continue

            current_size = os.path.getsize(image_path)

            if current_size == last_size and current_size > 0:
                break  # File size stabilized
            last_size = current_size
            time.sleep(0.2)

        # ---- Safe processing block ----
        try:
            results = process_image(model, image_path)
            log_detection(results)

            # Move processed image to archive
            dest_path = os.path.join(PROCESSED_ARCHIVE, os.path.basename(image_path))
            os.rename(image_path, dest_path)

            print(f"Processed and archived: {dest_path}")

        except Exception as e:
            print(f" Error processing {image_path}: {e}")

if __name__ == "__main__":
    event_handler = StreamHandler()
    observer = Observer()
    observer.schedule(event_handler, path=STREAM_FOLDER, recursive=False)
    observer.start()
    print("Consumer running... watching stream folder.")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        observer.stop()
    observer.join()