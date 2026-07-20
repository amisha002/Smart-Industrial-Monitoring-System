"""Debug detection script: prints boxes, confidences, and class names for images or webcam.

Usage examples:
  python detect_debug.py --weights runs/detect/train2/weights/best.pt --source test/images/00020_jpg.rf.abe4d0d5d5829754ec268692af2e7307.jpg --conf 0.2
  python detect_debug.py --weights runs/detect/train2/weights/best.pt --source 0 --conf 0.2
"""
import argparse
import os
import sys

import cv2
from ultralytics import YOLO


def parse_args():
    p = argparse.ArgumentParser()
    p.add_argument('--weights', default='runs/detect/train2/weights/best.pt')
    p.add_argument('--source', default='0', help='image file, folder, video file, or camera index')
    p.add_argument('--imgsz', type=int, default=640)
    p.add_argument('--conf', type=float, default=0.5)
    p.add_argument('--save', action='store_true')
    p.add_argument('--out', default='runs/detect/debug', help='output folder when --save')
    return p.parse_args()


def ensure_list(x):
    return x if isinstance(x, (list, tuple)) else [x]


def main():
    args = parse_args()
    weights = args.weights
    if not os.path.isfile(weights):
        print(f'Weights not found: {weights}')
        sys.exit(1)

    model = YOLO(weights)
    source = args.source
    if source.isdigit():
        source_var = int(source)
    else:
        source_var = source

    os.makedirs(args.out, exist_ok=True)

    # Run inference
    results = model(source_var, imgsz=args.imgsz, conf=args.conf, verbose=False)

    print('Model classes:', model.names)

    for i, r in enumerate(results):
        print(f'--- Result {i} ---')
        boxes = getattr(r, 'boxes', None)
        if boxes is None or len(getattr(boxes, 'xyxy', [])) == 0:
            print('No detections')
            continue

        # extract numpy arrays if available
        try:
            xyxy = boxes.xyxy.cpu().numpy()
            confs = boxes.conf.cpu().numpy()
            cls = boxes.cls.cpu().numpy().astype(int)
        except Exception:
            # fallback: try list attributes
            xyxy = boxes.xyxy
            confs = boxes.conf
            cls = boxes.cls

        for bbox, c, cl in zip(xyxy, confs, cls):
            x1, y1, x2, y2 = bbox
            name = model.names[int(cl)] if int(cl) in model.names else str(cl)
            print(f'class_id={int(cl)} name={name} conf={float(c):.3f} bbox={[int(x1),int(y1),int(x2),int(y2)]}')

        # show / save annotated frame
        try:
            annotated = r.plot()
        except Exception:
            annotated = None

        if annotated is not None:
            winname = 'Detect Debug'
            cv2.namedWindow(winname, cv2.WINDOW_NORMAL)
            cv2.imshow(winname, annotated)
            cv2.waitKey(1)
            if args.save:
                out_path = os.path.join(args.out, f'debug_{i}.jpg')
                cv2.imwrite(out_path, annotated)
                print(f'Saved annotated output to {out_path}')

    print('Done')
    cv2.destroyAllWindows()


if __name__ == '__main__':
    main()
