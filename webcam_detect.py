import argparse
import os
import sys

import cv2
from ultralytics import YOLO


def parse_args():
    parser = argparse.ArgumentParser(description='PPE detection webcam demo with popup display.')
    parser.add_argument('--weights', default='runs/detect/train2/weights/best.pt',
                        help='Path to model weights file')
    parser.add_argument('--source', default='0',
                        help='Camera index or video file path (default: 0)')
    parser.add_argument('--imgsz', type=int, default=640,
                        help='Inference image size')
    parser.add_argument('--conf', type=float, default=0.5,
                        help='Confidence threshold')
    parser.add_argument('--window', default='PPE Detection Webcam',
                        help='Window title for popup display')
    parser.add_argument('--save', action='store_true',
                        help='Save frames to runs/detect/webcam if enabled')
    return parser.parse_args()


def main():
    args = parse_args()

    if not os.path.isfile(args.weights):
        print(f'Error: weights file not found: {args.weights}')
        sys.exit(1)

    source = args.source
    if source.isdigit():
        source = int(source)

    cap = cv2.VideoCapture(source)
    if not cap.isOpened():
        print(f'Error: could not open video source: {args.source}')
        sys.exit(1)

    model = YOLO(args.weights)
    cv2.namedWindow(args.window, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(args.window, 960, 540)

    save_dir = None
    if args.save:
        save_dir = os.path.join('runs', 'detect', 'webcam')
        os.makedirs(save_dir, exist_ok=True)
        print(f'Saving webcam frames to: {save_dir}')

    frame_index = 0
    print('Press q in the popup window to exit.')

    while True:
        ret, frame = cap.read()
        if not ret:
            print('No frame received from webcam. Exiting.')
            break

        results = model(frame, imgsz=args.imgsz, conf=args.conf, verbose=False)
        annotated = frame
        for result in results:
            annotated = result.plot()

        cv2.imshow(args.window, annotated)

        if args.save:
            save_path = os.path.join(save_dir, f'frame_{frame_index:04d}.jpg')
            cv2.imwrite(save_path, annotated)
            frame_index += 1

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    cap.release()
    cv2.destroyAllWindows()


if __name__ == '__main__':
    main()
