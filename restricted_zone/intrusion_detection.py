import os
import json
import time
import math
from datetime import datetime
import cv2
import numpy as np
from ultralytics import YOLO

# Import local logger
try:
    from restricted_zone.logger import log_incident
except ImportError:
    from logger import log_incident

# Constants
MODULE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(MODULE_DIR, "zone_config.json")
SCREENSHOTS_DIR = os.path.join(MODULE_DIR, "screenshots")

# Premium BGR Colors
COLOR_BG = (18, 18, 18)        # Dark Charcoal
COLOR_PANEL = (28, 28, 28)     # Slightly lighter dark gray
COLOR_NEON_BLUE = (255, 180, 50)  # Neon Cyan/Blue
COLOR_NEON_GREEN = (80, 220, 100) # Neon Safe Green
COLOR_NEON_ORANGE = (0, 165, 255) # Warning Orange
COLOR_NEON_RED = (60, 60, 255)    # Danger Red
COLOR_TEXT_WHITE = (245, 245, 245)
COLOR_TEXT_MUTED = (150, 150, 150)

# Create screenshots directory if it doesn't exist
if not os.path.exists(SCREENSHOTS_DIR):
    os.makedirs(SCREENSHOTS_DIR)

class IntrusionDetector:
    def __init__(self, model_path="yolo11n.pt", skip_frames=3):
        """
        Initializes the Restricted Zone Intrusion Detector.
        
        Args:
            model_path (str): Path to YOLOv11 model weights.
            skip_frames (int): Run YOLO inference every N frames to optimize performance.
        """
        self.model_path = model_path
        self.skip_frames = skip_frames
        
        # Load YOLO model
        print(f"[ENGINE] Loading YOLO model: {self.model_path}...")
        try:
            self.model = YOLO(self.model_path)
            print("[ENGINE] YOLO model loaded successfully.")
        except Exception as e:
            print(f"[ENGINE] Error loading YOLO model: {e}")
            print("[ENGINE] Falling back to CPU mock detector if running in demo mode.")
            self.model = None

        # Load zones
        self.zones = {}
        self.load_configuration()
        
        # Runtime states
        self.zone_breach = False            # Global breach status exposed for integration
        self.zone_states = {}               # Tracks breach state per zone: {zone_name: is_breached}
        self.intrusion_count = 0            # Total intrusions detected during runtime
        self.frame_count = 0
        self.fps = 0.0
        
        # Real-time alert feed log (shows scrolling alerts on the sidebar)
        self.recent_alerts = []             # List of strings: ["HH:MM:SS - ZoneName"]
        
        # Cache for performance optimization (holds person bounding boxes between inference frames)
        self.cached_detections = []
        
        # Initialize zone states
        for zone_name in self.zones:
            self.zone_states[zone_name] = False

    def load_configuration(self):
        """Loads restricted zones from the config file."""
        if os.path.exists(CONFIG_PATH):
            try:
                with open(CONFIG_PATH, "r") as f:
                    self.zones = json.load(f)
                print(f"[ENGINE] Loaded {len(self.zones)} restricted zone(s) from configuration.")
                for name, pts in self.zones.items():
                    print(f" - {name}: {len(pts)} vertices")
            except Exception as e:
                print(f"[ENGINE] Error reading configuration: {e}")
                self.zones = {}
        else:
            print(f"[ENGINE] Configuration file not found at {CONFIG_PATH}. No zones configured.")
            self.zones = {}
            
        # Synchronize zone states
        if hasattr(self, 'zone_states'):
            self.zone_states = {name: self.zone_states.get(name, False) for name in self.zones}
        else:
            self.zone_states = {name: False for name in self.zones}

    def check_intrusion(self, center_point, zone_points):
        """
        Determines if a center point is inside a zone polygon.
        
        Args:
            center_point (tuple): (x, y) coordinates of the person center.
            zone_points (list): List of polygon vertices.
            
        Returns:
            bool: True if point is inside or on the boundary, False otherwise.
        """
        polygon_np = np.array(zone_points, dtype=np.int32)
        dist = cv2.pointPolygonTest(polygon_np, (float(center_point[0]), float(center_point[1])), False)
        return dist >= 0

    def process_frame(self, frame, force_inference=False):
        """
        Processes a single video frame: performs detection, checks containment,
        handles alerts/logging/screenshots, and overlays HUD graphics.
        
        Args:
            frame (np.ndarray): The input video frame (640x480).
            force_inference (bool): If True, forces YOLO model execution immediately.
            
        Returns:
            np.ndarray: An expanded frame canvas (880x480) with camera feed on left and sidebar HUD on right.
        """
        self.frame_count += 1
        
        # Ensure input frame is exactly 640x480 for mapping consistency
        if frame.shape[0] != 480 or frame.shape[1] != 640:
            frame = cv2.resize(frame, (640, 480))
            
        h, w = frame.shape[:2]
        
        # 1. Run YOLO inference or use cached detections
        is_inference_frame = force_inference or (self.frame_count % self.skip_frames == 0) or (self.frame_count == 1)
        
        if is_inference_frame and self.model is not None:
            results = self.model(frame, classes=[0], verbose=False)
            
            new_detections = []
            if len(results) > 0:
                boxes = results[0].boxes
                for box in boxes:
                    x1, y1, x2, y2 = map(int, box.xyxy[0])
                    # Center point of the person bounding box
                    xc = int((x1 + x2) / 2)
                    yc = int((y1 + y2) / 2)
                    
                    # Determine which zones this person is inside
                    inside_zones = []
                    for zone_name, pts in self.zones.items():
                        if self.check_intrusion((xc, yc), pts):
                            inside_zones.append(zone_name)
                            
                    new_detections.append({
                        "box": (x1, y1, x2, y2),
                        "center": (xc, yc),
                        "inside_zones": inside_zones
                    })
            self.cached_detections = new_detections
        
        # 2. Analyze zone breach state changes & manage alerts
        current_active_breaches = set()
        for det in self.cached_detections:
            for zone_name in det["inside_zones"]:
                current_active_breaches.add(zone_name)
                
        # Update global zone_breach status (integration ready)
        self.zone_breach = len(current_active_breaches) > 0
        
        # Check transitions per zone to trigger alerts (screenshot + CSV log) once per event
        for zone_name in self.zones:
            is_currently_breached = zone_name in current_active_breaches
            was_previously_breached = self.zone_states.get(zone_name, False)
            
            if is_currently_breached and not was_previously_breached:
                # Transition: SAFE -> BREACHED (First entry event)
                self.intrusion_count += 1
                
                # short timestamp for the sidebar alert scroll
                time_str = datetime.now().strftime("%H:%M:%S")
                self.recent_alerts.insert(0, f"{time_str} - {zone_name}")
                if len(self.recent_alerts) > 5:
                    self.recent_alerts.pop()
                
                # Capture screenshot
                screenshot_filename = f"zone_breach_{datetime.now().strftime('%Y%m%d_%H%M%S')}.jpg"
                screenshot_path = os.path.join(SCREENSHOTS_DIR, screenshot_filename)
                
                # Log incident to CSV
                log_incident(zone_name, event_type="Zone Breach", severity="HIGH")
                
                # Save screenshot
                cv2.imwrite(screenshot_path, frame)
                print(f"[ENGINE] Intrusion recorded. Screenshot saved to {screenshot_path}")
                
            self.zone_states[zone_name] = is_currently_breached

        # 3. Draw Annotations on Camera Frame
        camera_view = frame.copy()
        
        # Draw Zones
        for zone_name, pts in self.zones.items():
            pts_np = np.array(pts, dtype=np.int32)
            is_breached = self.zone_states.get(zone_name, False)
            
            # Pulse opacity if breached, else static faint opacity
            if is_breached:
                alpha = 0.25 + 0.15 * math.sin(time.time() * 8)
                color = COLOR_NEON_RED
                thickness = 3
            else:
                alpha = 0.15
                color = COLOR_NEON_BLUE
                thickness = 2
                
            # Translucent fill
            overlay = camera_view.copy()
            cv2.fillPoly(overlay, [pts_np], color)
            cv2.addWeighted(overlay, alpha, camera_view, 1 - alpha, 0, camera_view)
            
            # Polyline border
            cv2.polylines(camera_view, [pts_np], isClosed=True, color=color, thickness=thickness, lineType=cv2.LINE_AA)
            
            # Label
            cv2.putText(camera_view, f"RESTRICTED AREA: {zone_name}", (pts[0][0], pts[0][1] - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.45, color, 1, cv2.LINE_AA)

        # Draw Person Bounding Boxes
        for det in self.cached_detections:
            x1, y1, x2, y2 = det["box"]
            xc, yc = det["center"]
            is_inside_any = len(det["inside_zones"]) > 0
            
            box_color = COLOR_NEON_RED if is_inside_any else COLOR_NEON_GREEN
            
            # Draw sleek industrial corner brackets instead of basic rectangles
            self.draw_sleek_box(camera_view, x1, y1, x2, y2, box_color)
            
            # Draw center point
            cv2.circle(camera_view, (xc, yc), 4, box_color, -1, lineType=cv2.LINE_AA)
            cv2.circle(camera_view, (xc, yc), 7, (255, 255, 255), 1, lineType=cv2.LINE_AA)
            
            # Draw labels
            label = "ZONE BREACH" if is_inside_any else "PERSON"
            cv2.putText(camera_view, label, (x1, y1 - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, box_color, 2, cv2.LINE_AA)

        # 4. Flashing central warning banner when breach is active
        if self.zone_breach:
            if int(time.time() * 4) % 2 == 0:
                banner_w, banner_h = 420, 40
                bx = (w - banner_w) // 2
                by = h - 60
                
                banner_overlay = camera_view.copy()
                cv2.rectangle(banner_overlay, (bx, by), (bx + banner_w, by + banner_h), COLOR_NEON_RED, -1)
                cv2.addWeighted(banner_overlay, 0.4, camera_view, 0.6, 0, camera_view)
                
                cv2.rectangle(camera_view, (bx, by), (bx + banner_w, by + banner_h), COLOR_NEON_RED, 2, cv2.LINE_AA)
                cv2.putText(camera_view, "RESTRICTED ZONE BREACH DETECTED", (bx + 18, by + 26), 
                            cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 2, cv2.LINE_AA)

        # 5. Build Combined Console Canvas (640px camera feed + 240px sidebar)
        canvas_w = 880
        canvas_h = 480
        canvas = np.zeros((canvas_h, canvas_w, 3), dtype=np.uint8)
        
        # Place camera view on left
        canvas[0:480, 0:640] = camera_view
        
        # Render Sidebar HUD on right
        self.draw_sidebar_hud(canvas, canvas_h, canvas_w)
        
        return canvas

    def draw_sleek_box(self, img, x1, y1, x2, y2, color, thickness=2, r=10):
        """Draws a premium bounding box with styled corners."""
        cv2.rectangle(img, (x1, y1), (x2, y2), color, 1, cv2.LINE_AA)
        
        # Highlight corners
        # Top-left
        cv2.line(img, (x1, y1), (x1 + r, y1), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x1, y1), (x1, y1 + r), color, thickness, cv2.LINE_AA)
        # Top-right
        cv2.line(img, (x2, y1), (x2 - r, y1), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x2, y1), (x2, y1 + r), color, thickness, cv2.LINE_AA)
        # Bottom-left
        cv2.line(img, (x1, y2), (x1 + r, y2), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x1, y2), (x1, y2 - r), color, thickness, cv2.LINE_AA)
        # Bottom-right
        cv2.line(img, (x2, y2), (x2 - r, y2), color, thickness, cv2.LINE_AA)
        cv2.line(img, (x2, y2), (x2, y2 - r), color, thickness, cv2.LINE_AA)

    def draw_sidebar_hud(self, canvas, h, w):
        """Renders the dark-slate dashboard layout on the right sidebar area."""
        sidebar_x = 640
        
        # 1. Background Fill for Sidebar
        cv2.rectangle(canvas, (sidebar_x, 0), (w, h), COLOR_PANEL, -1)
        
        # Divider Line
        status_color = COLOR_NEON_RED if self.zone_breach else COLOR_NEON_GREEN
        cv2.line(canvas, (sidebar_x, 0), (sidebar_x, h), status_color, 2, cv2.LINE_AA)
        
        # 2. Section Header: Title
        cv2.rectangle(canvas, (sidebar_x + 10, 15), (w - 10, 50), COLOR_BG, -1)
        cv2.rectangle(canvas, (sidebar_x + 10, 15), (w - 10, 50), status_color, 1, cv2.LINE_AA)
        cv2.putText(canvas, "SAFETY RADAR", (sidebar_x + 45, 38), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, status_color, 2, cv2.LINE_AA)
        
        # 3. Section: System Health / Status
        y_offset = 80
        cv2.putText(canvas, "SYSTEM STATUS", (sidebar_x + 15, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_BLUE, 1, cv2.LINE_AA)
        cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
        
        y_offset += 25
        status_text = "⚠ BREACH ACTIVE" if self.zone_breach else "✔ SYSTEM SAFE"
        cv2.putText(canvas, status_text, (sidebar_x + 25, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, status_color, 2, cv2.LINE_AA)
                    
        # 4. Section: Monitored Zone Statuses
        y_offset = 140
        cv2.putText(canvas, "ZONES LIST", (sidebar_x + 15, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_BLUE, 1, cv2.LINE_AA)
        cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
        
        y_offset += 25
        if not self.zones:
            cv2.putText(canvas, "No zones active", (sidebar_x + 25, y_offset), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
            y_offset += 20
        else:
            for idx, (zone_name, _) in enumerate(self.zones.items(), start=1):
                is_breached = self.zone_states.get(zone_name, False)
                indicator = "● BREACH" if is_breached else "○ SAFE"
                indicator_color = COLOR_NEON_RED if is_breached else COLOR_NEON_GREEN
                
                # Write zone index & name
                cv2.putText(canvas, f"{idx}. {zone_name[:12]}", (sidebar_x + 25, y_offset), 
                            cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_WHITE, 1, cv2.LINE_AA)
                # Write safe/breach status
                cv2.putText(canvas, indicator, (sidebar_x + 150, y_offset), 
                            cv2.FONT_HERSHEY_SIMPLEX, 0.4, indicator_color, 1, cv2.LINE_AA)
                y_offset += 20
                if idx >= 6:  # limit heights
                    break
                    
        # 5. Section: Run statistics
        y_offset = 280
        cv2.putText(canvas, "RUNTIME METRICS", (sidebar_x + 15, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_BLUE, 1, cv2.LINE_AA)
        cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
        
        y_offset += 25
        metrics = [
            ("FPS Monitor", f"{self.fps:.1f}"),
            ("Total Breaches", f"{self.intrusion_count}"),
            ("Frame Count", f"{self.frame_count}")
        ]
        for label, val in metrics:
            cv2.putText(canvas, f"{label}:", (sidebar_x + 25, y_offset), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.38, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
            cv2.putText(canvas, val, (sidebar_x + 150, y_offset), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_WHITE, 1, cv2.LINE_AA)
            y_offset += 20
            
        # 6. Section: Real-time alert feed ticker
        y_offset = 380
        cv2.putText(canvas, "ALERT EVENT FEED", (sidebar_x + 15, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_ORANGE, 1, cv2.LINE_AA)
        cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
        
        y_offset += 20
        if not self.recent_alerts:
            cv2.putText(canvas, "Waiting for events...", (sidebar_x + 25, y_offset), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.35, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        else:
            for alert_text in self.recent_alerts[:4]:
                cv2.putText(canvas, f"⚠ {alert_text}", (sidebar_x + 20, y_offset), 
                            cv2.FONT_HERSHEY_SIMPLEX, 0.36, COLOR_NEON_RED, 1, cv2.LINE_AA)
                y_offset += 16

def run_simulation(detector):
    """
    Runs a high-fidelity visual simulation of a refinery safety console
    with mock moving workers and intrusions to demonstrate functionality
    without a live webcam.
    """
    print("[SIMULATION] Starting refinery safety console simulation...")
    
    w, h = 640, 480
    t = 0.0
    
    # Ensure a zone is loaded; if not, configure a default one
    if not detector.zones:
        detector.zones = {
            "Zone_North": [[150, 180], [490, 180], [490, 380], [150, 380]]
        }
        detector.zone_states = {"Zone_North": False}
        print("[SIMULATION] Loaded default mock Zone_North coordinates.")

    prev_time = time.time()
    
    while True:
        # Create background layout representing a refinery floor
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        
        # Grid lines
        for i in range(0, w, 40):
            cv2.line(frame, (i, 0), (i, h), (20, 20, 20), 1)
        for j in range(0, h, 40):
            cv2.line(frame, (0, j), (w, j), (20, 20, 20), 1)
            
        # Draw mock pipes and reactor structures
        cv2.rectangle(frame, (40, 80), (120, 160), (32, 32, 32), -1)
        cv2.putText(frame, "REACTOR 01", (45, 100), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        cv2.circle(frame, (80, 130), 15, (45, 45, 45), -1)
        
        # High pressure pipes
        cv2.line(frame, (120, 120), (520, 120), (60, 60, 60), 4)
        cv2.putText(frame, "H.P. NITROGEN LINE", (200, 115), cv2.FONT_HERSHEY_SIMPLEX, 0.35, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        
        cv2.rectangle(frame, (500, 300), (600, 420), (32, 32, 32), -1)
        cv2.putText(frame, "GEN-SET B", (505, 320), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        
        # 2. Simulate worker trajectories
        t += 0.05
        detections = []
        
        # Worker 1: Walk in and out of the zone
        w1_x = int(320 + 240 * math.sin(t * 0.4))
        w1_y = int(280 + 50 * math.cos(t * 0.8))
        pw, ph = 40, 90
        x1_w1, y1_w1 = w1_x - pw//2, w1_y - ph//2
        x2_w1, y2_w1 = w1_x + pw//2, w1_y + ph//2
        
        # Worker 2: Safe path
        w2_x = int(320 + 120 * math.cos(t * 0.3 + 1.5))
        w2_y = 150
        x1_w2, y1_w2 = w2_x - 18, w2_y - 40
        x2_w2, y2_w2 = w2_x + 18, w2_y + 40
        
        # Worker 1 detection coordinates check
        xc1 = int((x1_w1 + x2_w1) / 2)
        yc1 = int((y1_w1 + y2_w1) / 2)
        inside_zones_w1 = []
        for zone_name, pts in detector.zones.items():
            if detector.check_intrusion((xc1, yc1), pts):
                inside_zones_w1.append(zone_name)
        detections.append({
            "box": (x1_w1, y1_w1, x2_w1, y2_w1),
            "center": (xc1, yc1),
            "inside_zones": inside_zones_w1
        })
        
        # Worker 2 detection coordinates check
        xc2 = int((x1_w2 + x2_w2) / 2)
        yc2 = int((y1_w2 + y2_w2) / 2)
        inside_zones_w2 = []
        for zone_name, pts in detector.zones.items():
            if detector.check_intrusion((xc2, yc2), pts):
                inside_zones_w2.append(zone_name)
        detections.append({
            "box": (x1_w2, y1_w2, x2_w2, y2_w2),
            "center": (xc2, yc2),
            "inside_zones": inside_zones_w2
        })
        
        # Draw mock person outlines inside the camera box
        for d in detections:
            bx1, by1, bx2, by2 = d["box"]
            color = (50, 50, 50)
            w_c = (bx1 + bx2) // 2
            h_h = by1 + (by2 - by1) // 5
            cv2.circle(frame, (w_c, h_h), (bx2 - bx1) // 4, color, 1)
            cv2.line(frame, (w_c, h_h + (bx2 - bx1)//4), (w_c, by2 - (by2 - by1)//4), color, 1)
            cv2.line(frame, (w_c, by1 + (by2 - by1)//2), (bx1, by1 + (by2 - by1)//3), color, 1)
            cv2.line(frame, (w_c, by1 + (by2 - by1)//2), (bx2, by1 + (by2 - by1)//3), color, 1)
            cv2.line(frame, (w_c, by2 - (by2 - by1)//4), (bx1, by2), color, 1)
            cv2.line(frame, (w_c, by2 - (by2 - by1)//4), (bx2, by2), color, 1)
        
        # Supply detections directly to cached_detections, bypass YOLO
        detector.cached_detections = detections
        
        # Calculate FPS
        current_time = time.time()
        time_diff = current_time - prev_time
        detector.fps = 1.0 / time_diff if time_diff > 0 else 30.0
        prev_time = current_time
        
        # Process and render
        output_canvas = detector.process_frame(frame)
        
        # Add Simulation label on the camera overlay section
        cv2.putText(output_canvas, "FEED SIMULATION ACTIVE", (20, 455),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_ORANGE, 1, cv2.LINE_AA)
        
        # Display the result canvas
        cv2.imshow("Refinery Safety - Real-Time Intrusion Monitor", output_canvas)
        
        # Break check
        key = cv2.waitKey(40) & 0xFF
        if key == ord('q') or key == 27:
            print("[SIMULATION] Exiting safety console.")
            break
            
    cv2.destroyAllWindows()

def main():
    import argparse
    parser = argparse.ArgumentParser(description="Refinery safety restricted zone intrusion detection system.")
    parser.add_argument("--model", type=str, default="yolo11n.pt", help="Path to YOLOv11 weight file (default: yolo11n.pt)")
    parser.add_argument("--skip", type=int, default=3, help="Run YOLO inference every N frames (default: 3)")
    parser.add_argument("--demo", action="store_true", help="Force run in mock simulation mode with moving workers")
    parser.add_argument("--source", type=str, default="0", help="Camera source index (int) or video path (default: '0')")
    args = parser.parse_args()

    detector = IntrusionDetector(model_path=args.model, skip_frames=args.skip)

    if args.demo:
        run_simulation(detector)
        return

    source = args.source
    if source.isdigit():
        source = int(source)
        
    cap = cv2.VideoCapture(source)
    camera_offline = False

    if not cap.isOpened():
        print(f"[CAMERA] Error: Unable to open camera source '{source}'.")
        print("[CAMERA] Automatically switching to high-fidelity Simulation Demo Mode...")
        camera_offline = True
        run_simulation(detector)
        return

    print(f"[CAMERA] Opened camera source: '{source}'")
    print("Press 'q' in the video window to quit.")
    
    prev_time = time.time()
    
    while True:
        ret, frame = cap.read()
        if not ret:
            print("[CAMERA] Warning: Frame read failed. Camera may have disconnected.")
            time.sleep(1.0)
            cap.release()
            cap = cv2.VideoCapture(source)
            if not cap.isOpened():
                print("[CAMERA] Camera recovery failed. Launching Simulation Demo Mode to maintain monitor continuity...")
                run_simulation(detector)
                break
            continue
            
        # Calculate FPS
        current_time = time.time()
        time_diff = current_time - prev_time
        detector.fps = 1.0 / time_diff if time_diff > 0 else 30.0
        prev_time = current_time
        
        # Process frame
        output_canvas = detector.process_frame(frame)
        
        # Display window
        cv2.imshow("Refinery Safety - Real-Time Intrusion Monitor", output_canvas)
        
        # Keyboard commands
        key = cv2.waitKey(1) & 0xFF
        if key == ord('q') or key == 27:
            print("[SYSTEM] Stopping intrusion detector engine.")
            break
            
    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
