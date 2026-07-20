import os
from ultralytics import YOLO

def load_model(weights_path: str):
    if not os.path.isfile(weights_path):
        raise FileNotFoundError(f'Weights not found: {weights_path}')
    model = YOLO(weights_path)
    return model

def detect(model, frame, conf_thresh: float = 0.4, imgsz: int = 640):
    """Run model on a single frame and return normalized detection dicts.

    Output list of dicts:
    {"class_name":..., "confidence":..., "bbox":[x1,y1,x2,y2]}
    """
    results = model(frame, imgsz=imgsz, conf=conf_thresh, verbose=False)
    out = []
    # iterate results (usually single item for image/frame)
    for r in results:
        boxes = getattr(r, 'boxes', None)
        if boxes is None:
            continue
        try:
            xyxy = boxes.xyxy.cpu().numpy()
            confs = boxes.conf.cpu().numpy()
            cls = boxes.cls.cpu().numpy().astype(int)
        except Exception:
            xyxy = boxes.xyxy
            confs = boxes.conf
            cls = boxes.cls

        for bbox, conf, cl in zip(xyxy, confs, cls):
            x1, y1, x2, y2 = [float(v) for v in bbox]
            name = model.names[int(cl)] if int(cl) in model.names else str(cl)
            
            # Prevent false positive shirt detections by enforcing a higher confidence threshold
            # for safety overalls/vests (since normal shirts match with lower confidence).
            if name in ('Vest', 'IFR_suit') and float(conf) < 0.65:
                continue
                
            if name == 'Vest':
                name = 'IFR_suit'
            out.append({
                "class_name": name,
                "confidence": float(conf),
                "bbox": [x1, y1, x2, y2],
            })

    return out
