import os
import sys
import time
import math
import shutil
import numpy as np

# Ensure restricted_zone is in path
MODULE_DIR = os.path.dirname(os.path.abspath(__file__))
if MODULE_DIR not in sys.path:
    sys.path.append(MODULE_DIR)

# Import module classes
from intrusion_detection import IntrusionDetector

def run_headless_test():
    print("==================================================")
    print("      INTEGRATION TEST: INTRUSION DETECTOR       ")
    print("==================================================")
    
    # 1. Setup clean test directories or use existing ones (we will keep existing config)
    # Ensure a zone config exists for testing
    config_path = os.path.join(MODULE_DIR, "zone_config.json")
    if not os.path.exists(config_path):
        test_config = {
            "Test_Zone": [[150, 150], [490, 150], [490, 390], [150, 390]]
        }
        import json
        with open(config_path, "w") as f:
            json.dump(test_config, f, indent=4)
        print(f"[TEST] Created default test zone config at {config_path}")
        
    # 2. Initialize detector
    detector = IntrusionDetector(model_path="yolo11n.pt")
    detector.model = None  # Disable YOLO model during simulation test so it doesn't clear mocked coordinates on inference frames

    
    # Force default zone for consistent testing
    detector.zones = {
        "Test_Zone": [[150, 150], [490, 150], [490, 390], [150, 390]]
    }
    detector.zone_states = {"Test_Zone": False}
        
    print(f"[TEST] Target Zones: {list(detector.zones.keys())}")
    
    # Clear previous logs and screenshots to ensure our verification is precise
    logs_dir = os.path.join(MODULE_DIR, "logs")
    log_file = os.path.join(logs_dir, "incident_log.csv")
    screenshots_dir = os.path.join(MODULE_DIR, "screenshots")
    
    if os.path.exists(log_file):
        try:
            os.remove(log_file)
            print("[TEST] Cleared previous incident log for test isolation.")
        except Exception as e:
            print(f"[TEST] Could not clear log: {e}")
            
    # Count screenshots before
    pre_screenshots = []
    if os.path.exists(screenshots_dir):
        pre_screenshots = [f for f in os.listdir(screenshots_dir) if f.endswith('.jpg')]
    
    # 3. Simulate 80 frames of movement
    # Frame size 640x480
    w, h = 640, 480
    
    print("\n[TEST] Simulating worker walking in and out of the restricted zone...")
    
    breach_detected_during_test = False
    breach_returned_to_safe = False
    
    # We will simulate a single worker moving horizontally across the screen
    # Zone is located between x=150 and x=490
    for frame_idx in range(1, 101):
        # Background canvas
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        
        # Simulating x coordinate from x=50 (outside) to x=320 (inside) to x=580 (outside)
        # We complete one full traverse in 100 frames
        t = frame_idx / 100.0 * math.pi
        w1_x = int(320 - 270 * math.cos(t)) # Starts at 50, reaches 320 at mid, ends at 590
        w1_y = 250 # Always vertically inside the zone (150 < y < 390)
        
        # Mock detection bbox
        pw, ph = 40, 80
        x1, y1 = w1_x - pw//2, w1_y - ph//2
        x2, y2 = w1_x + pw//2, w1_y + ph//2
        
        # Check containment
        xc = int((x1 + x2) / 2)
        yc = int((y1 + y2) / 2)
        
        inside_zones = []
        for zone_name, pts in detector.zones.items():
            if detector.check_intrusion((xc, yc), pts):
                inside_zones.append(zone_name)
                
        # Mock the cached_detections list directly
        detector.cached_detections = [{
            "box": (x1, y1, x2, y2),
            "center": (xc, yc),
            "inside_zones": inside_zones
        }]
        
        # Run process_frame (this triggers alert actions, screenshot captures, and log updates)
        processed = detector.process_frame(frame)
        
        # Monitor states
        if detector.zone_breach:
            breach_detected_during_test = True
            # Print state details at transition
            if len(inside_zones) > 0 and detector.zone_states[inside_zones[0]] and frame_idx % 10 == 0:
                print(f"  - Frame {frame_idx:03d}: Worker at x={w1_x} inside {inside_zones[0]}. Zone Breach: {detector.zone_breach}")
        else:
            if breach_detected_during_test:
                breach_returned_to_safe = True
                
    # 4. Assertions & Validation
    print("\n==================================================")
    print("               TEST VALIDATION                    ")
    print("==================================================")
    
    # Check breach states
    print(f"1. Did detector flag a zone breach during walk-in?   -> {breach_detected_during_test}")
    print(f"2. Did status reset to SAFE after worker walked out? -> {breach_returned_to_safe}")
    
    # Check CSV Log
    log_created = os.path.exists(log_file)
    log_has_entries = False
    log_row_count = 0
    if log_created:
        with open(log_file, "r") as f:
            lines = f.readlines()
            log_row_count = len(lines) - 1 # discount header
            log_has_entries = log_row_count > 0
            
    print(f"3. CSV log file created at logs/incident_log.csv?      -> {log_created}")
    print(f"4. CSV log contains alert entries (count: {log_row_count})?   -> {log_has_entries}")
    
    # Check Screenshots
    post_screenshots = []
    if os.path.exists(screenshots_dir):
        post_screenshots = [f for f in os.listdir(screenshots_dir) if f.endswith('.jpg')]
    
    new_screenshots = [f for f in post_screenshots if f not in pre_screenshots]
    screenshot_saved = len(new_screenshots) > 0
    print(f"5. Screenshot saved in screenshots/ folder?         -> {screenshot_saved} (Found: {new_screenshots})")
    
    # Check integration ready interface
    print(f"6. integration status zone_breach property?          -> Current: {detector.zone_breach}")
    print(f"7. Total cumulative intrusions logged during run?   -> {detector.intrusion_count}")
    
    # Verify overall success
    success = (
        breach_detected_during_test and 
        breach_returned_to_safe and 
        log_created and 
        log_has_entries and 
        screenshot_saved and 
        detector.intrusion_count == 1 # Worker entered once, so total intrusion should be exactly 1!
    )
    
    if success:
        print("\n[SUCCESS] Integration test passed! All safety logic behaves correctly.")
        return 0
    else:
        print("\n[FAILURE] Integration test failed. Review log outputs and state transitions.")
        return 1

if __name__ == "__main__":
    sys.exit(run_headless_test())
