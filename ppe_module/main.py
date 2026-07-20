import os
import sys
import argparse
import cv2
import time
from datetime import datetime
import numpy as np

from detector import load_model, detect
from association import associate
from rule_engine import check_compliance
from hud import draw_hud
from logger import ViolationLogger
from utils import PersonTracker, FPSCalculator, trigger_alarm

REQUIRED_PPE = [
    "Hard_hat",
    "IFR_suit",
    "Safety_boots",
]

def letterbox(img, target_w=1280, target_h=720):
    """Resizes and pads an image to target resolution while preserving aspect ratio."""
    h, w, c = img.shape
    scale = min(target_w / w, target_h / h)
    nw, nh = int(w * scale), int(h * scale)
    
    # Resize keeping aspect ratio
    resized = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_LINEAR)
    
    # Create black canvas
    canvas = np.zeros((target_h, target_w, 3), dtype=np.uint8)
    
    # Paste resized image in center
    dx = (target_w - nw) // 2
    dy = (target_h - nh) // 2
    canvas[dy:dy+nh, dx:dx+nw] = resized
    
    return canvas

def frames_from_source(source):
    # Image file
    if os.path.isfile(source) and source.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp', '.webp')):
        img = cv2.imread(source)
        if img is None:
            raise ValueError(f'Could not read image: {source}')
        yield img
        return

    # Directory of images
    if os.path.isdir(source):
        for fn in sorted(os.listdir(source)):
            path = os.path.join(source, fn)
            if os.path.isfile(path) and path.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp', '.webp')):
                img = cv2.imread(path)
                if img is None:
                    continue
                yield img
        return

    # Video or webcam index
    src = int(source) if source.isdigit() else source
    cap = cv2.VideoCapture(src)
    if not cap.isOpened():
        raise ValueError(f'Cannot open source: {source}')
    
    # Notify connected once
    print("Camera Connected")
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        yield frame
    cap.release()

def parse_args():
    p = argparse.ArgumentParser(description="IOCL Refinery Safety Monitor Console")
    p.add_argument('--weights', default='runs/detect/train2/weights/best.pt',
                   help='Path to YOLOv11 model best.pt weights')
    p.add_argument('--source', default='0',
                   help='Camera index, video path, image path, or image directory')
    p.add_argument('--imgsz', type=int, default=640, help='Inference image size')
    p.add_argument('--conf', type=float, default=0.5, help='Confidence threshold')
    p.add_argument('--window', default='IOCL Refinery PPE Monitor', help='Display window name')
    p.add_argument('--save', action='store_true', help='Save HUD annotated frames')
    p.add_argument('--skip-frames', type=int, default=1, 
                   help='Run inference every N frames for speed. Set to 1 to run on all frames.')
    return p.parse_args()

def main():
    args = parse_args()
    
    print("System Started")
    
    if not os.path.isfile(args.weights):
        print(f'Error: Weights not found at {args.weights}')
        sys.exit(1)

    model = load_model(args.weights)
    logger = ViolationLogger()
    tracker = PersonTracker(max_lost_frames=30)
    fps_calc = FPSCalculator()
    
    cv2.namedWindow(args.window, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(args.window, 1280, 720)

    # Output save directory if requested
    if args.save:
        outdir = os.path.join('runs', 'detect', 'monitor')
        os.makedirs(outdir, exist_ok=True)
        
    frame_count = 0
    total_violations_event_count = 0
    
    # Cache for skipped frames
    cached_raw_dets = []
    cached_person_results = []

    # Detect if we should use frame-skipping (only on video / webcam streams)
    is_image = args.source.lower().endswith(('.jpg', '.jpeg', '.png', '.bmp', '.webp'))
    is_dir = os.path.isdir(args.source)
    should_skip = not (is_image or is_dir)
    skip_interval = args.skip_frames

    # If it is a local image file, we print Camera Connected to keep output uniform
    if is_image or is_dir:
        print("Camera Connected")

    try:
        # Cache for letterboxed frame on skipped loops
        cached_frame_1280 = None

        for frame in frames_from_source(args.source):
            orig_h, orig_w, _ = frame.shape
            frame_count += 1
            
            # Update FPS calculation
            fps = fps_calc.update()
            
            # Check if this frame requires running inference
            if not should_skip or (frame_count - 1) % skip_interval == 0 or not cached_person_results:
                # 1. Run YOLO Object Detection on the ORIGINAL frame (no padding/distortion!)
                dets = detect(model, frame, conf_thresh=args.conf, imgsz=args.imgsz)
                
                # 2. Letterbox the frame to 1280x720 for display
                frame_1280 = letterbox(frame)
                
                # 3. Calculate scaling and padding offsets
                scale = min(1280 / orig_w, 720 / orig_h)
                nw, nh = int(orig_w * scale), int(orig_h * scale)
                dx = (1280 - nw) // 2
                dy = (720 - nh) // 2
                
                # 4. Map detection bounding boxes to the 1280x720 canvas space
                mapped_dets = []
                for d in dets:
                    bx = d['bbox']
                    mx1 = bx[0] * scale + dx
                    my1 = bx[1] * scale + dy
                    mx2 = bx[2] * scale + dx
                    my2 = bx[3] * scale + dy
                    mapped_dets.append({
                        'class_name': d['class_name'],
                        'confidence': d['confidence'],
                        'bbox': [mx1, my1, mx2, my2]
                    })
                
                cached_raw_dets = mapped_dets
                
                # 5. Associate PPE items to Person boxes (running in original frame space)
                persons = associate(dets, required_ppe=REQUIRED_PPE)
                
                # 6. Check compliance rules for associated persons and map boxes to 1280x720 space
                person_results = []
                for pr in persons:
                    res = check_compliance(pr)
                    pbox = pr['person_box']
                    mx1 = pbox[0] * scale + dx
                    my1 = pbox[1] * scale + dy
                    mx2 = pbox[2] * scale + dx
                    my2 = pbox[3] * scale + dy
                    person_results.append({
                        'person_id': pr['person_id'],
                        'person_box': [mx1, my1, mx2, my2],
                        'person_confidence': pr.get('person_confidence', 1.0),
                        'helmet_present': pr['helmet_present'],
                        'ifr_present': pr['ifr_present'],
                        'boots_present': pr['boots_present'],
                        'status': res['status'],
                        'missing_items': res['missing_items'],
                    })
                
                # 7. Update box tracking to maintain stable IDs across frames
                tracker.update(person_results)
                
                # Overwrite transient ID with stable tracking ID
                for pr in person_results:
                    pr['person_id'] = pr['tracked_id']
                    
                # 8. Process Violation Events (Screenshots, logging, alarm play)
                screenshot_saved_this_frame = False
                for pr in person_results:
                    pid = pr['person_id']
                    status = pr['status']
                    missing = pr['missing_items']
                    
                    track = tracker.tracks[pid]
                    
                    if status == 'RULE VIOLATED':
                        if not track.get('has_violation', False):
                            # Transition from SAFE -> VIOLATED: Log new violation
                            track['has_violation'] = True
                            
                            # Log to CSV
                            logger.log_event(
                                person_id=pid,
                                helmet_secured=pr['helmet_present'],
                                suit_secured=pr['ifr_present'],
                                shoes_secured=pr['boots_present'],
                                compliance=False,
                                confidence=pr['person_confidence']
                            )
                            
                            # Capture and save screenshot (use the letterboxed frame)
                            if not screenshot_saved_this_frame:
                                sc_name = logger.save_screenshot(frame_1280)
                                screenshot_saved_this_frame = True
                                print("Screenshot Saved")
                            
                            # Print to stdout
                            print("PPE Violation Detected")
                            
                            # Play alert sound
                            trigger_alarm('alert.wav')
                            
                            total_violations_event_count += 1
                            
                    elif status == 'PPE COMPLIANT':
                        if track.get('has_violation', False):
                            # Transition from VIOLATED -> SAFE: Cleared
                            track['has_violation'] = False
                            print("Violation Cleared")
                
                # Cache results for skipped frames
                cached_person_results = person_results
                cached_frame_1280 = frame_1280
            
            else:
                # Skipped frame: reuse previous detection results and tracking details
                # We still need to letterbox the new frame
                cached_frame_1280 = letterbox(frame)

            # 9. Render HUD elements and telemetry panels
            counters = {'violations': total_violations_event_count}
            annotated_frame = draw_hud(cached_frame_1280, cached_person_results, cached_raw_dets, counters, fps, camera_status="ACTIVE")
            
            # Show display popup
            cv2.imshow(args.window, annotated_frame)
            
            # Save frame if enabled
            if args.save:
                outpath = os.path.join(outdir, f'frame_{int(time.time()*1000)}.jpg')
                cv2.imwrite(outpath, annotated_frame)

            # Wait indefinitely (cv2.waitKey(0)) for static images/folders to allow manual review.
            # Press 'q' to quit, or any other key to proceed to the next image.
            delay = 0 if (is_image or is_dir) else 1
            if cv2.waitKey(delay) & 0xFF == ord('q'):
                break

    except KeyboardInterrupt:
        pass
    finally:
        cv2.destroyAllWindows()
        print("System Stopped")

if __name__ == '__main__':
    main()
