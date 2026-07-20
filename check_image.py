import argparse
import os
import sys

import cv2
from ultralytics import YOLO


def parse_args():
    parser = argparse.ArgumentParser(description='Run PPE detection on a single image and show results.')
    parser.add_argument('--image', '-i', required=True, help='Path to the image file')
    parser.add_argument('--weights', '-w', default='runs/detect/train2/weights/best.pt', help='Path to model weights')
    parser.add_argument('--conf', '-c', type=float, default=0.5, help='Confidence threshold')
    parser.add_argument('--imgsz', '-s', type=int, default=640, help='Inference image size')
    parser.add_argument('--save', action='store_true', help='Save annotated output to runs/detect/image')
    return parser.parse_args()


def main():
    args = parse_args()
    if not os.path.isfile(args.image):
        print(f'Error: image file not found: {args.image}')
        sys.exit(1)
    if not os.path.isfile(args.weights):
        print(f'Error: weights file not found: {args.weights}')
        sys.exit(1)

    model = YOLO(args.weights)
    results = model(args.image, imgsz=args.imgsz, conf=args.conf, verbose=False)

    print('Model classes:', model.names)
    for i, result in enumerate(results):
        boxes = getattr(result, 'boxes', None)
        if boxes is None or len(getattr(boxes, 'xyxy', [])) == 0:
            print('No detections for image:', args.image)
            continue

        try:
            xyxy = boxes.xyxy.cpu().numpy()
            confs = boxes.conf.cpu().numpy()
            cls = boxes.cls.cpu().numpy().astype(int)
        except Exception:
            xyxy = boxes.xyxy
            confs = boxes.conf
            cls = boxes.cls

        print(f'--- Detections ({len(confs)}) ---')
        for bbox, conf, c in zip(xyxy, confs, cls):
            label = model.names[int(c)] if int(c) in model.names else str(c)
            x1, y1, x2, y2 = [int(v) for v in bbox]
            print(f'{label}: {conf:.3f} bbox=({x1},{y1},{x2},{y2})')

        annotated = result.plot()
        window_name = 'PPE Detection Result'
        cv2.imshow(window_name, annotated)
        cv2.waitKey(0)
        cv2.destroyAllWindows()

        if args.save:
            save_dir = os.path.join('runs', 'detect', 'image')
            os.makedirs(save_dir, exist_ok=True)
            out_path = os.path.join(save_dir, os.path.basename(args.image))
            cv2.imwrite(out_path, annotated)
            print('Saved annotated image to', out_path)


if __name__ == '__main__':
    main()
