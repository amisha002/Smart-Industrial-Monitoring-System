import os
import json
import cv2
import numpy as np

# Config file location
MODULE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(MODULE_DIR, "zone_config.json")

# Global variables for mouse drawing state
active_points = []
saved_zones = {}
window_name = "Refinery Safety - Zone Configuration Tool"
mouse_x, mouse_y = -1, -1

# Premium BGR Colors
COLOR_BG = (18, 18, 18)        # Dark Charcoal
COLOR_PANEL = (28, 28, 28)     # Slightly lighter dark gray
COLOR_NEON_BLUE = (255, 180, 50)  # Neon Cyan/Blue
COLOR_NEON_GREEN = (80, 220, 100) # Neon Safe Green
COLOR_NEON_ORANGE = (0, 165, 255) # Warning Orange
COLOR_NEON_RED = (60, 60, 255)    # Danger Red
COLOR_TEXT_WHITE = (245, 245, 245)
COLOR_TEXT_MUTED = (150, 150, 150)

def load_zones():
    """Loads zones from the zone_config.json file."""
    global saved_zones
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r") as f:
                saved_zones = json.load(f)
            print(f"[CONFIG] Loaded {len(saved_zones)} zone(s) from {CONFIG_PATH}")
        except Exception as e:
            print(f"[CONFIG] Error loading config: {e}")
            saved_zones = {}
    else:
        print("[CONFIG] No existing configuration found. Creating new.")
        saved_zones = {}

def save_zones():
    """Saves the saved_zones dict to zone_config.json."""
    try:
        with open(CONFIG_PATH, "w") as f:
            json.dump(saved_zones, f, indent=4)
        print(f"[CONFIG] Saved {len(saved_zones)} zone(s) to {CONFIG_PATH}")
    except Exception as e:
        print(f"[CONFIG] Error saving config: {e}")

def mouse_callback(event, x, y, flags, param):
    """Callback function for handling mouse click and move events."""
    global active_points, mouse_x, mouse_y
    
    # Track cursor position for crosshairs (only inside camera canvas x < 640)
    if x < 640:
        mouse_x, mouse_y = x, y
    else:
        mouse_x, mouse_y = -1, -1
        
    # Left click: Add point (only inside camera canvas x < 640)
    if event == cv2.EVENT_LBUTTONDOWN and x < 640:
        active_points.append([x, y])
        print(f"[MOUSE] Point added: ({x}, {y}) - Total points: {len(active_points)}")
        
    # Right click: Undo last point
    elif event == cv2.EVENT_RBUTTONDOWN:
        if active_points:
            removed = active_points.pop()
            print(f"[MOUSE] Removed last point: {removed}")
        else:
            print("[MOUSE] No points to remove.")

def draw_hud_panel(canvas, h, w):
    """Renders a modern sidebar dashboard panel on the right side of the canvas."""
    sidebar_x = 640
    
    # 1. Background Fill for Sidebar Panel
    cv2.rectangle(canvas, (sidebar_x, 0), (w, h), COLOR_PANEL, -1)
    
    # Divider Border
    cv2.line(canvas, (sidebar_x, 0), (sidebar_x, h), COLOR_NEON_BLUE, 2, cv2.LINE_AA)
    
    # 2. Section Header: Title
    cv2.rectangle(canvas, (sidebar_x + 10, 15), (w - 10, 50), COLOR_BG, -1)
    cv2.rectangle(canvas, (sidebar_x + 10, 15), (w - 10, 50), COLOR_NEON_BLUE, 1, cv2.LINE_AA)
    cv2.putText(canvas, "SAFETY CONSOLE", (sidebar_x + 35, 38), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, COLOR_NEON_BLUE, 2, cv2.LINE_AA)
    
    # 3. Section: Monitored Zones
    y_offset = 80
    cv2.putText(canvas, "MONITORED ZONES", (sidebar_x + 15, y_offset), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_GREEN, 1, cv2.LINE_AA)
    cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
    
    y_offset += 25
    if not saved_zones:
        cv2.putText(canvas, "No zones configured", (sidebar_x + 25, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        y_offset += 20
    else:
        for idx, (zone_name, pts) in enumerate(saved_zones.items(), start=1):
            zone_text = f"[{idx}] {zone_name} ({len(pts)} pts)"
            cv2.putText(canvas, zone_text, (sidebar_x + 25, y_offset), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_WHITE, 1, cv2.LINE_AA)
            y_offset += 20
            if idx >= 8:  # Limit list display height
                cv2.putText(canvas, "...more in config", (sidebar_x + 25, y_offset), 
                            cv2.FONT_HERSHEY_SIMPLEX, 0.35, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
                y_offset += 15
                break
                
    # 4. Section: Active Selection Stats
    y_offset = 260
    cv2.putText(canvas, "ACTIVE POLYGON", (sidebar_x + 15, y_offset), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_ORANGE, 1, cv2.LINE_AA)
    cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
    
    y_offset += 25
    pts_count = len(active_points)
    cv2.putText(canvas, f"Selected Points: {pts_count}", (sidebar_x + 25, y_offset), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_WHITE, 1, cv2.LINE_AA)
    
    status_msg = "Ready to Save (Press S)" if pts_count >= 3 else "Add vertices (Min 3)"
    status_color = COLOR_NEON_GREEN if pts_count >= 3 else COLOR_TEXT_MUTED
    cv2.putText(canvas, status_msg, (sidebar_x + 25, y_offset + 20), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.35, status_color, 1, cv2.LINE_AA)
                
    # 5. Section: Controls
    y_offset = 350
    cv2.putText(canvas, "COMMAND CONSOLE", (sidebar_x + 15, y_offset), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_NEON_BLUE, 1, cv2.LINE_AA)
    cv2.line(canvas, (sidebar_x + 15, y_offset + 5), (w - 15, y_offset + 5), (50, 50, 50), 1)
    
    y_offset += 20
    shortcuts = [
        ("L-Click", "Add Point"),
        ("R-Click", "Undo Corner"),
        ("S Key", "Save Active Zone"),
        ("D Key", "Delete Zone"),
        ("C Key", "Clear Selection"),
        ("Q Key", "Exit Configurator")
    ]
    
    for key_lbl, desc in shortcuts:
        cv2.putText(canvas, f"{key_lbl:7s}: {desc}", (sidebar_x + 20, y_offset), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.35, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)
        y_offset += 16

def draw_overlay(frame):
    """Draws saved zones and the active clicked lines inside the camera view area (x < 640)."""
    overlay = frame.copy()
    
    # 1. Draw saved zones (semi-transparent filled polygons and borders)
    for zone_name, pts in saved_zones.items():
        pts_np = np.array(pts, dtype=np.int32)
        if len(pts_np) > 2:
            # Draw semi-transparent fill
            cv2.fillPoly(overlay, [pts_np], (255, 100, 0)) # Light Blue/Cyan fill in BGR
            # Draw border
            cv2.polylines(frame, [pts_np], isClosed=True, color=(255, 150, 0), thickness=2, lineType=cv2.LINE_AA)
            
            # Label the zone near its first point
            cv2.putText(
                frame, 
                zone_name, 
                (pts[0][0], pts[0][1] - 8), 
                cv2.FONT_HERSHEY_SIMPLEX, 
                0.5, 
                (255, 200, 0), 
                1, 
                cv2.LINE_AA
            )
            
    # Apply alpha blending for filled zones
    cv2.addWeighted(overlay, 0.3, frame, 0.7, 0, frame)
    
    # 2. Draw current active polygon being drawn
    if len(active_points) > 0:
        if len(active_points) > 1:
            pts_np = np.array(active_points, dtype=np.int32)
            cv2.polylines(frame, [pts_np], isClosed=False, color=(0, 165, 255), thickness=2, lineType=cv2.LINE_AA) # Orange
        
        # Draw circles at vertices
        for pt in active_points:
            cv2.circle(frame, tuple(pt), 4, (0, 0, 255), -1, lineType=cv2.LINE_AA) # Red dots
            
        # Draw dashed line to mouse coordinate (implied close)
        if len(active_points) > 2:
            cv2.line(frame, tuple(active_points[-1]), tuple(active_points[0]), (0, 165, 255), 1, cv2.LINE_AA)

    # 3. Draw high-tech alignment crosshair target
    if mouse_x != -1 and mouse_y != -1:
        # Faint coordinate guide lines
        cv2.line(frame, (mouse_x, 0), (mouse_x, 480), (80, 80, 80), 1, cv2.LINE_AA)
        cv2.line(frame, (0, mouse_y), (640, mouse_y), (80, 80, 80), 1, cv2.LINE_AA)
        
        # Tiny center target circle
        cv2.circle(frame, (mouse_x, mouse_y), 5, COLOR_NEON_BLUE, 1, cv2.LINE_AA)
        
        # Coordinate text near mouse
        cv2.putText(frame, f"X:{mouse_x} Y:{mouse_y}", (mouse_x + 10, mouse_y - 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.35, COLOR_NEON_BLUE, 1, cv2.LINE_AA)

def main():
    global active_points, saved_zones
    
    print("==================================================")
    print("    Restricted Zone Configuration Tool Startup    ")
    print("==================================================")
    
    # Load previously saved zones
    load_zones()
    
    # Open camera connection
    cap = cv2.VideoCapture(0)
    
    # Create window and bind mouse callback
    cv2.namedWindow(window_name)
    cv2.setMouseCallback(window_name, mouse_callback)
    
    camera_offline = False
    
    if not cap.isOpened():
        print("[CAMERA] Warning: Unable to open webcam 0. Starting Demo Mode with mock video canvas.")
        camera_offline = True

    print("\nControls (HUD Sidebar displays active shortcuts):")
    print(" - Click vertices in the left window frame to draw zones.")
    print(" - Press 's' to name and save the currently drawn zone.")
    print(" - Press 'd' to delete a previously saved zone quickly.")
    print(" - Press 'c' to clear current active points.")
    print(" - Press 'q' or ESC to quit.")
    print("==================================================")

    # Full frame canvas width includes 640px camera feed and 240px sidebar panel
    canvas_w = 880
    canvas_h = 480

    while True:
        if not camera_offline:
            ret, frame = cap.read()
            if not ret:
                print("[CAMERA] Lost camera connection. Switching to demo canvas.")
                camera_offline = True
                continue
            # Resize source to exactly 640x480 for consistent mapping
            if frame.shape[0] != 480 or frame.shape[1] != 640:
                frame = cv2.resize(frame, (640, 480))
        else:
            # Generate dummy frame (640x480 dark grid background)
            frame = np.zeros((480, 640, 3), dtype=np.uint8)
            # Add grid lines
            for i in range(0, 640, 40):
                cv2.line(frame, (i, 0), (i, 480), (25, 25, 25), 1)
            for j in range(0, 480, 40):
                cv2.line(frame, (0, j), (640, j), (25, 25, 25), 1)
            
            # Status indicators
            cv2.putText(frame, "CAM-001: OFFLINE (DEMO MODE)", (20, 35), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, COLOR_NEON_ORANGE, 1, cv2.LINE_AA)
            cv2.putText(frame, "Mock workspace canvas active", (20, 58), 
                        cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_TEXT_MUTED, 1, cv2.LINE_AA)

        # Draw overlays on the camera section
        camera_section = frame.copy()
        draw_overlay(camera_section)
        
        # Build total canvas (640px camera + 240px HUD panel)
        canvas = np.zeros((canvas_h, canvas_w, 3), dtype=np.uint8)
        canvas[0:480, 0:640] = camera_section
        
        # Draw side HUD panel
        draw_hud_panel(canvas, canvas_h, canvas_w)
        
        # Display the frame
        cv2.imshow(window_name, canvas)
        
        # Keyboard inputs
        key = cv2.waitKey(30) & 0xFF
        
        # 'q' or ESC -> exit
        if key == ord('q') or key == 27:
            print("[SYSTEM] Exiting configuration tool.")
            break
            
        # 'c' -> clear active points
        elif key == ord('c'):
            active_points = []
            print("[MOUSE] Cleared active drawing points.")
            
        # 'd' -> delete a saved zone quickly
        elif key == ord('d'):
            if not saved_zones:
                print("[WARNING] No zones available to delete.")
                continue
                
            import tkinter as tk
            from tkinter import simpledialog
            
            root = tk.Tk()
            root.withdraw()
            
            zone_list = list(saved_zones.keys())
            prompt_lines = ["Select zone index to delete:"]
            for idx, z_name in enumerate(zone_list, start=1):
                prompt_lines.append(f"[{idx}] {z_name}")
            
            prompt_text = "\n".join(prompt_lines)
            sel = simpledialog.askstring("Delete Zone", prompt_text)
            root.destroy()
            
            if sel:
                sel = sel.strip()
                if sel.isdigit():
                    idx_to_del = int(sel) - 1
                    if 0 <= idx_to_del < len(zone_list):
                        target_zone = zone_list[idx_to_del]
                        del saved_zones[target_zone]
                        save_zones()
                        print(f"[CONFIG] Deleted zone '{target_zone}'.")
                    else:
                        print("[WARNING] Invalid zone index number.")
                elif sel in saved_zones:
                    del saved_zones[sel]
                    save_zones()
                    print(f"[CONFIG] Deleted zone '{sel}'.")
                else:
                    print(f"[WARNING] Selection not recognized.")
            
        # 's' -> save zone
        elif key == ord('s'):
            if len(active_points) < 3:
                print("[WARNING] A zone must contain at least 3 points to form a polygon.")
                continue
            
            import tkinter as tk
            from tkinter import simpledialog
            
            root = tk.Tk()
            root.withdraw()
            
            zone_name = simpledialog.askstring("Save Zone", "Enter unique name for this zone (e.g. Zone_North, zone1):")
            root.destroy()
            
            if zone_name is not None:
                zone_name = zone_name.strip()
                if not zone_name:
                    zone_name = f"Zone_{len(saved_zones) + 1}"
                
                saved_zones[zone_name] = list(active_points)
                save_zones()
                
                # Clear active points after saving
                active_points = []
                print(f"[CONFIG] Active points saved to {zone_name} and cleared from canvas.")
            
    # Cleanup
    if not camera_offline:
        cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
