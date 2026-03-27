
# ZeaScope AI — Maize Disease Detection System

ZeaScope AI is an end-to-end drone intelligence system for 
real-time detection of maize crop diseases. It combines a 
trained YOLOv8 object detection model with a simulated drone 
streaming pipeline, a secured FastAPI backend, and a live 
React monitoring dashboard.

The system detects four classes of maize condition from 
drone imagery — Corn Rust, Leaf Blight, Leaf Spot, and 
Healthy — and presents detections in real time through a 
professional field intelligence dashboard with role-based 
access control.

The architecture mirrors how a production agricultural drone 
system would operate: a producer simulates the drone 
streaming images at 1 FPS, a consumer runs inference and 
logs results, and a dashboard gives operators and supervisors 
live visibility into field health as the scan progresses.

## Key Features

- Real-time YOLOv8 inference on a simulated 1 FPS drone stream
- Producer-consumer pipeline architecture
- FastAPI backend with JWT authentication and role-based access
- Three access levels — Admin, Operator, and Viewer
- Live React dashboard with annotated feed, analytics, 
  detection log, and session summary
- Overall model mAP of 0.903 across four disease classes
- Trained on 10,000 images sourced from Roboflow

## Disease Classes

| Class | Severity | Color |
|---|---|---|
| Leaf Blight | High | Orange |
| Corn Rust | Medium | Red |
| Leaf Spot | Low | Yellow |
| Healthy | — | Green |



## System Architecture

The system consists of two components:

**Producer** — reads images from `data/input/` and streams them 
to `data/stream/` at 1 FPS, simulating a live drone feed.

**Consumer** — watches `data/stream/`, runs YOLOv8 inference, 
draws bounding boxes, saves annotated images and JSON logs.

**API** — FastAPI backend exposing endpoints to start/stop the 
pipeline and serve detection results.

**Dashboard** — React frontend with live feed, analytics, 
detection log, and JWT authentication.

## Dataset

Sourced from Roboflow — 10,000 images across four classes.
Link: https://universe.roboflow.com/maize-sl986/maize-detection-ojwjw/dataset/8#

## Model

Trained for 60 epochs using YOLOv8 with PyTorch.
The training notebook is in `notebooks/training.ipynb`.

Download `best.pt` and place it in `models/`:
Link:https://drive.google.com/file/d/1TVbY_M6WsAjRerlimbtBM2dhyXMp4oWE/view?usp=sharing

## Setup Instructions

### Backend

1. Create and activate a virtual environment:
```bash
python -m venv venv
venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Place `best.pt` in the `models/` folder

4. Start the API:
```bash
uvicorn api.main:app --reload
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Running the System

1. Open the dashboard at http://localhost:5173
2. Log in with one of the demo accounts:
   - admin@zeascope.ai / zeascope2026
   - operator@zeascope.ai / operator2026
   - viewer@zeascope.ai / viewer2026
3. Click Start Consumer then Start Producer
4. Watch the live feed update as images are processed

## Tech Stack
- Pytorch
- OpenCV
- YOLOv8 (Ultralytics)
- FastAPI
- React + Vite
- Recharts
- JWT Authentication
