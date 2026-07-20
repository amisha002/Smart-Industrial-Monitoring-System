import cv2
import numpy as np
import time
from datetime import datetime
from typing import List, Dict, Any

# Colors (BGR format)
COLOR_HELMET = (0, 255, 0)       # Green
COLOR_SUIT = (255, 0, 0)        # Blue
COLOR_SHOES = (0, 165, 255)      # Orange
COLOR_PERSON_SAFE = (255, 255, 255)  # White
COLOR_VIOLATION = (0, 0, 255)    # Red
COLOR_TEXT_DARK = (20, 20, 20)
COLOR_TEXT_LIGHT = (255, 255, 255)
COLOR_PANEL_BG = (30, 25, 20)    # Dark slate-brown
COLOR_HEADER_BG = (20, 20, 20)
COLOR_GOLD = (0, 200, 255)
COLOR_CYAN = (255, 255, 0)

def draw_semi_transparent_rect(img, x1, y1, x2, y2, color, alpha):
    """Draws a semi-transparent rectangle on the image."""
    sub_img = img[y1:y2, x1:x2]
    rect = np.full(sub_img.shape, color, dtype=np.uint8)
    res = cv2.addWeighted(sub_img, 1.0 - alpha, rect, alpha, 0)
    img[y1:y2, x1:x2] = res

def draw_corner_brackets(img, bbox, color, thickness=3, d=25):
    """Draws industrial-style corner brackets around a bounding box with anti-aliasing."""
    x1, y1, x2, y2 = [int(v) for v in bbox]
    w = x2 - x1
    h = y2 - y1
    # Adjust corner line length based on box size
    d = min(d, w // 3, h // 3)
    
    # Top-Left
    cv2.line(img, (x1, y1), (x1 + d, y1), color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, (x1, y1), (x1, y1 + d), color, thickness, lineType=cv2.LINE_AA)
    
    # Top-Right
    cv2.line(img, (x2, y1), (x2 - d, y1), color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, (x2, y1), (x2, y1 + d), color, thickness, lineType=cv2.LINE_AA)
    
    # Bottom-Left
    cv2.line(img, (x1, y2), (x1 + d, y2), color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, (x1, y2), (x1, y2 - d), color, thickness, lineType=cv2.LINE_AA)
    
    # Bottom-Right
    cv2.line(img, (x2, y2), (x2 - d, y2), color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, (x2, y2), (x2, y2 - d), color, thickness, lineType=cv2.LINE_AA)

def draw_checkmark(img, x, y, size=12, color=(0, 255, 0), thickness=2):
    """Draws a checkmark (✔) at the specified coordinates using lines."""
    # Checkmark vertices relative to (x, y) starting point
    p1 = (x, y + int(size * 0.5))
    p2 = (x + int(size * 0.35), y + size - 2)
    p3 = (x + size, y)
    cv2.line(img, p1, p2, color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, p2, p3, color, thickness, lineType=cv2.LINE_AA)

def draw_cross(img, x, y, size=12, color=(0, 0, 255), thickness=2):
    """Draws a cross (✖) at the specified coordinates using lines."""
    p1 = (x, y)
    p2 = (x + size, y + size)
    p3 = (x + size, y)
    p4 = (x, y + size)
    cv2.line(img, p1, p2, color, thickness, lineType=cv2.LINE_AA)
    cv2.line(img, p3, p4, color, thickness, lineType=cv2.LINE_AA)

def draw_text_with_symbols(img, text, org, font_face, font_scale, color, thickness):
    """Renders text and substitutes '✓' with a custom line-drawn checkmark to support Unicode in OpenCV."""
    x, y = org
    # Measure typical text height
    (tw, th), baseline = cv2.getTextSize("H", font_face, font_scale, thickness)
    
    if '✓' in text:
        parts = text.split('✓')
        # Draw prefix
        prefix = parts[0]
        cv2.putText(img, prefix, (x, y), font_face, font_scale, color, thickness, lineType=cv2.LINE_AA)
        
        # Get width of prefix
        (pw, ph), _ = cv2.getTextSize(prefix, font_face, font_scale, thickness)
        
        # Draw checkmark
        symbol_x = x + pw + 2
        symbol_y = y - th
        draw_checkmark(img, symbol_x, symbol_y, size=th, color=COLOR_HELMET, thickness=thickness)
        
        # Draw suffix if any
        if len(parts) > 1:
            suffix = parts[1]
            cv2.putText(img, suffix, (symbol_x + th + 6, y), font_face, font_scale, color, thickness, lineType=cv2.LINE_AA)
    else:
        cv2.putText(img, text, (x, y), font_face, font_scale, color, thickness, lineType=cv2.LINE_AA)

def draw_professional_label(img, bbox, text, color, text_color=COLOR_TEXT_LIGHT, font_scale=0.4):
    """Draws a filled high-contrast tag label above the bounding box."""
    x1, y1, x2, y2 = [int(v) for v in bbox]
    font_face = cv2.FONT_HERSHEY_SIMPLEX
    
    # We standardise text height measurement
    (tw, th), baseline = cv2.getTextSize(text.replace('✓', ' '), font_face, font_scale, 1)
    
    # Draw filled rectangle for label background
    label_h = th + 10
    label_w = tw + 10
    if '✓' in text:
        # Give extra space for checkmark
        label_w += 10
        
    ly1 = max(y1 - label_h, 0)
    ly2 = y1
    lx1 = x1
    lx2 = min(x1 + label_w, img.shape[1])
    
    cv2.rectangle(img, (lx1, ly1), (lx2, ly2), color, -1)
    # Draw label text
    draw_text_with_symbols(img, text, (lx1 + 5, ly2 - 5), font_face, font_scale, text_color, 1)

def draw_hud(frame, person_results: List[dict], raw_detections: List[dict], counters: dict, fps: float, camera_status: str = "ACTIVE"):
    """Main HUD drawing routine. Resizes input frame to 1280x720 and overlays HUD."""
    # Ensure standard frame size
    h, w, c = frame.shape
    if w != 1280 or h != 720:
        frame = cv2.resize(frame, (1280, 720))

    # --- 1. BOXES AND LABELS OVERLAY ON MAIN STREAM AREA (Render first so panels overlap them) ---
    # Bounding boxes for PPE elements
    for d in raw_detections:
        cls_name = d['class_name']
        if cls_name == 'Person':
            continue  # Drawn in next loop from person_results for compliant color matching
        
        box = d['bbox']
        conf = d['confidence']
        
        if cls_name == 'Hard_hat':
            color = COLOR_HELMET
            lbl = f"HELMET ✓ {int(conf*100)}%"
        elif cls_name == 'IFR_suit':
            color = COLOR_SUIT
            lbl = f"IFR SUIT ✓ {int(conf*100)}%"
        elif cls_name == 'Safety_boots':
            color = COLOR_SHOES
            lbl = f"SAFETY SHOES ✓ {int(conf*100)}%"
        else:
            continue
            
        draw_corner_brackets(frame, box, color, thickness=3)
        draw_professional_label(frame, box, lbl, color, COLOR_TEXT_LIGHT, font_scale=0.35)

    # Bounding boxes for Persons based on compliance status
    for pr in person_results:
        box = pr['person_box']
        person_id = pr['person_id']
        is_compliant = pr['status'] == 'PPE COMPLIANT'
        
        color = COLOR_PERSON_SAFE if is_compliant else COLOR_VIOLATION
        draw_corner_brackets(frame, box, color, thickness=3)
        
        lbl = f"PERSON #{person_id}"
        text_color = COLOR_TEXT_DARK if is_compliant else COLOR_TEXT_LIGHT
        draw_professional_label(frame, box, lbl, color, text_color, font_scale=0.35)

    # --- 2. SAFETY TELEMETRY PANEL (Left, Top) ---
    draw_semi_transparent_rect(frame, 15, 85, 265, 325, COLOR_PANEL_BG, 0.75)
    cv2.rectangle(frame, (15, 85), (265, 325), (100, 100, 100), 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, "SAFETY TELEMETRY", (30, 115), cv2.FONT_HERSHEY_DUPLEX, 0.45, COLOR_GOLD, 1, lineType=cv2.LINE_AA)
    cv2.line(frame, (30, 125), (250, 125), (100, 100, 100), 1, lineType=cv2.LINE_AA)

    # Telemetry data computation
    num_persons = len(person_results)
    any_helmet_missing = any(not pr.get('helmet_present', False) for pr in person_results) if num_persons > 0 else False
    any_suit_missing = any(not pr.get('ifr_present', False) for pr in person_results) if num_persons > 0 else False
    any_shoes_missing = any(not pr.get('boots_present', False) for pr in person_results) if num_persons > 0 else False
    has_violations = any(pr['status'] == 'RULE VIOLATED' for pr in person_results)
    overall_compliance = not has_violations if num_persons > 0 else True

    # Render Telemetry Items
    # Helmet
    cv2.putText(frame, "Helmet      :", (30, 155), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    helmet_str, helmet_col = ("MISSING", COLOR_VIOLATION) if any_helmet_missing else ("SECURED", COLOR_HELMET)
    cv2.putText(frame, helmet_str, (140, 155), cv2.FONT_HERSHEY_SIMPLEX, 0.4, helmet_col, 2, lineType=cv2.LINE_AA)

    # Suit
    cv2.putText(frame, "IFR Suit    :", (30, 185), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    suit_str, suit_col = ("MISSING", COLOR_VIOLATION) if any_suit_missing else ("SECURED", COLOR_HELMET)
    cv2.putText(frame, suit_str, (140, 185), cv2.FONT_HERSHEY_SIMPLEX, 0.4, suit_col, 2, lineType=cv2.LINE_AA)

    # Shoes
    cv2.putText(frame, "Safety Shoes:", (30, 215), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    shoes_str, shoes_col = ("MISSING", COLOR_VIOLATION) if any_shoes_missing else ("SECURED", COLOR_HELMET)
    cv2.putText(frame, shoes_str, (140, 215), cv2.FONT_HERSHEY_SIMPLEX, 0.4, shoes_col, 2, lineType=cv2.LINE_AA)

    # Compliance
    cv2.putText(frame, "Compliance  :", (30, 255), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    comp_str, comp_col = ("NO", COLOR_VIOLATION) if not overall_compliance else ("YES", COLOR_HELMET)
    cv2.putText(frame, comp_str, (140, 255), cv2.FONT_HERSHEY_SIMPLEX, 0.45, comp_col, 2, lineType=cv2.LINE_AA)

    # Persons count
    cv2.putText(frame, f"Persons     : {num_persons}", (30, 295), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)

    # --- 3. SYSTEM STATISTICS PANEL (Left, Bottom) ---
    draw_semi_transparent_rect(frame, 15, 340, 265, 560, COLOR_PANEL_BG, 0.75)
    cv2.rectangle(frame, (15, 340), (265, 560), (100, 100, 100), 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, "SYSTEM STATISTICS", (30, 370), cv2.FONT_HERSHEY_DUPLEX, 0.45, COLOR_GOLD, 1, lineType=cv2.LINE_AA)
    cv2.line(frame, (30, 380), (250, 380), (100, 100, 100), 1, lineType=cv2.LINE_AA)

    compliant_count = sum(1 for pr in person_results if pr['status'] == 'PPE COMPLIANT')
    violating_count = sum(1 for pr in person_results if pr['status'] == 'RULE VIOLATED')
    compliance_rate = (compliant_count / num_persons * 100.0) if num_persons > 0 else 100.0

    cv2.putText(frame, f"Persons Detected: {num_persons}", (30, 410), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, f"Compliant Workers: {compliant_count}", (30, 440), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_HELMET, 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, f"Non-Compliant: {violating_count}", (30, 470), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_VIOLATION, 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, f"Compliance %: {compliance_rate:.1f}%", (30, 500), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_CYAN, 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, f"Total Violations: {counters.get('violations', 0)}", (30, 530), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)

    # --- 4. COMPLIANCE CARDS SIDEBAR PANEL (Right) ---
    draw_semi_transparent_rect(frame, 1015, 85, 1265, 705, COLOR_PANEL_BG, 0.75)
    cv2.rectangle(frame, (1015, 85), (1265, 705), (100, 100, 100), 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, "COMPLIANCE CARDS", (1030, 115), cv2.FONT_HERSHEY_DUPLEX, 0.45, COLOR_GOLD, 1, lineType=cv2.LINE_AA)
    cv2.line(frame, (1030, 125), (1250, 125), (100, 100, 100), 1, lineType=cv2.LINE_AA)

    # Draw up to 3 worker compliance cards
    max_cards = 3
    for i, pr in enumerate(person_results[:max_cards]):
        y_start = 140 + i * 180
        is_compliant = pr['status'] == 'PPE COMPLIANT'
        card_border = COLOR_HELMET if is_compliant else COLOR_VIOLATION
        
        # Semi-transparent background for card
        draw_semi_transparent_rect(frame, 1025, y_start, 1255, y_start + 165, (15, 10, 5), 0.9)
        cv2.rectangle(frame, (1025, y_start), (1255, y_start + 165), card_border, 2, lineType=cv2.LINE_AA)
        
        # Worker Header
        cv2.putText(frame, f"Worker #{pr['person_id']}", (1040, y_start + 25), 
                    cv2.FONT_HERSHEY_DUPLEX, 0.45, COLOR_GOLD, 1, lineType=cv2.LINE_AA)
        
        # Helmet Status
        cv2.putText(frame, "Helmet ", (1040, y_start + 55), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
        if pr.get('helmet_present', False):
            draw_checkmark(frame, 1120, y_start + 45, size=12, color=COLOR_HELMET, thickness=2)
        else:
            draw_cross(frame, 1120, y_start + 45, size=12, color=COLOR_VIOLATION, thickness=2)

        # Suit Status
        cv2.putText(frame, "Suit   ", (1040, y_start + 85), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
        if pr.get('ifr_present', False):
            draw_checkmark(frame, 1120, y_start + 75, size=12, color=COLOR_HELMET, thickness=2)
        else:
            draw_cross(frame, 1120, y_start + 75, size=12, color=COLOR_VIOLATION, thickness=2)

        # Shoes Status
        cv2.putText(frame, "Shoes  ", (1040, y_start + 115), cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
        if pr.get('boots_present', False):
            draw_checkmark(frame, 1120, y_start + 105, size=12, color=COLOR_HELMET, thickness=2)
        else:
            draw_cross(frame, 1120, y_start + 105, size=12, color=COLOR_VIOLATION, thickness=2)

        # Status text
        status_text = "STATUS: SAFE" if is_compliant else "STATUS: NON COMPLIANT"
        status_color = COLOR_HELMET if is_compliant else COLOR_VIOLATION
        cv2.putText(frame, status_text, (1040, y_start + 145), cv2.FONT_HERSHEY_DUPLEX, 0.4, status_color, 1, lineType=cv2.LINE_AA)

    # Indicator for overflow workers
    if num_persons > max_cards:
        cv2.putText(frame, f"+ {num_persons - max_cards} more workers", (1040, 690), 
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, COLOR_CYAN, 1, lineType=cv2.LINE_AA)

    # --- 5. FLASHING VIOLATION WARNING BANNER (Draw above overlay panels) ---
    if has_violations:
        is_bright = int(time.time() * 2) % 2 == 0
        banner_col = COLOR_VIOLATION if is_bright else (0, 0, 60)
        
        cv2.rectangle(frame, (400, 645), (880, 695), banner_col, -1, lineType=cv2.LINE_AA)
        cv2.rectangle(frame, (400, 645), (880, 695), COLOR_TEXT_LIGHT, 2, lineType=cv2.LINE_AA)
        
        tx, ty = 430, 670
        pts = np.array([[tx, ty - 12], [tx - 12, ty + 12], [tx + 12, ty + 12]], np.int32)
        cv2.polylines(frame, [pts], True, COLOR_TEXT_LIGHT, 2, lineType=cv2.LINE_AA)
        cv2.putText(frame, "!", (tx - 3, ty + 8), cv2.FONT_HERSHEY_DUPLEX, 0.35, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
        
        cv2.putText(frame, "PPE VIOLATION DETECTED", (465, 678), 
                    cv2.FONT_HERSHEY_DUPLEX, 0.5, COLOR_TEXT_LIGHT, 2, lineType=cv2.LINE_AA)

    # --- 6. TOP HEADER BAR (Draw absolute last so it sits cleanly on top of all bounding boxes) ---
    draw_semi_transparent_rect(frame, 0, 0, 1280, 75, COLOR_HEADER_BG, 0.9)
    # Title (Scale reduced to 0.52 to fit next to status banner without overlap)
    cv2.putText(frame, "IOCL REFINERY PPE SAFETY MONITORING SYSTEM", (20, 32), 
                cv2.FONT_HERSHEY_DUPLEX, 0.52, COLOR_GOLD, 1, lineType=cv2.LINE_AA)
    # Camera Status
    status_color = (0, 255, 0) if camera_status == "ACTIVE" else (0, 0, 255)
    cv2.putText(frame, f"CAM_01 | CAMERA: {camera_status}", (20, 58), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, status_color, 1, lineType=cv2.LINE_AA)
    
    # Time & FPS
    timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    cv2.putText(frame, timestamp, (1050, 32), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    cv2.putText(frame, f"SYSTEM FPS: {fps:.1f}", (1050, 58), 
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)

    # Determine overall status banner condition
    is_critical = False
    if violating_count >= 2:
        is_critical = True
    else:
        for pr in person_results:
            if pr['status'] == 'RULE VIOLATED':
                missing = pr.get('missing_items', [])
                if 'Hard_hat' in missing:
                    is_critical = True
                if len(missing) == 3:
                    is_critical = True

    if is_critical:
        banner_text = "SYSTEM STATUS : CRITICAL"
        banner_bg = COLOR_VIOLATION
    elif has_violations:
        banner_text = "SYSTEM STATUS : PPE VIOLATION"
        banner_bg = COLOR_SHOES
    else:
        banner_text = "SYSTEM STATUS : SAFE"
        banner_bg = (0, 150, 0)

    # Draw Header Status Banner
    cv2.rectangle(frame, (480, 15), (800, 55), banner_bg, -1, lineType=cv2.LINE_AA)
    cv2.rectangle(frame, (480, 15), (800, 55), COLOR_TEXT_LIGHT, 1, lineType=cv2.LINE_AA)
    (tw, th), _ = cv2.getTextSize(banner_text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)
    tx = 480 + (320 - tw) // 2
    ty = 15 + (40 + th) // 2
    cv2.putText(frame, banner_text, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, 0.5, COLOR_TEXT_LIGHT, 2, lineType=cv2.LINE_AA)

    return frame
