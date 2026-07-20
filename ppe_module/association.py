from typing import List, Dict, Any

def _iou(boxA, boxB):
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])

    interW = max(0, xB - xA)
    interH = max(0, yB - yA)
    interArea = interW * interH
    if interArea == 0:
        return 0.0
    boxAArea = (boxA[2] - boxA[0]) * (boxA[3] - boxA[1])
    boxBArea = (boxB[2] - boxB[0]) * (boxB[3] - boxB[1])
    iou = interArea / float(boxAArea + boxBArea - interArea)
    return iou


def _contains(box, cx, cy):
    return box[0] <= cx <= box[2] and box[1] <= cy <= box[3]


def _contains_expanded(box, cx, cy):
    """Checks if point is within a vertically expanded bounding box to link stacked elements."""
    h = box[3] - box[1]
    # Expand vertical boundaries: 100% of height upwards, 300% downwards to capture helmet and boots
    y1_exp = box[1] - max(1.0 * h, 150.0)
    y2_exp = box[3] + max(3.0 * h, 400.0)
    # Expand horizontal boundaries (40 pixels lateral margin)
    x1_exp = box[0] - 40.0
    x2_exp = box[2] + 40.0
    return x1_exp <= cx <= x2_exp and y1_exp <= cy <= y2_exp


def associate(detections: List[Dict[str, Any]], required_ppe=None) -> List[Dict[str, Any]]:
    """Associate PPE detections to person boxes.

    detections: list of dict with keys class_name, confidence, bbox
    required_ppe: list of required PPE class names (strings)

    Returns list of person dicts:
    {
      person_id: int,
      person_box: [x1,y1,x2,y2],
      helmet_present: bool,
      ifr_present: bool,
      boots_present: bool,
      items_present: { 'Hard_hat': True, ... }
    }
    """
    if required_ppe is None:
        required_ppe = ["Hard_hat", "IFR_suit", "Safety_boots"]

    # Pre-process: Map Vest to IFR_suit to support both labels from model weights
    for d in detections:
        if d.get('class_name') == 'Vest':
            d['class_name'] = 'IFR_suit'

    persons = []
    ppe_items = []

    for d in detections:
        name = d.get('class_name')
        if name == 'Person':
            # Store confidence of person detection as well
            persons.append({'box': d['bbox'], 'confidence': d.get('confidence', 1.0), 'raw': d})
        elif name in required_ppe:
            ppe_items.append(d)

    # --- Synthesize a Person box if IFR_suit is detected without an overlapping Person box ---
    for item in ppe_items:
        if item['class_name'] == 'IFR_suit':
            ibox = item['bbox']
            has_overlap = False
            for p in persons:
                pbox = p['box']
                h = pbox[3] - pbox[1]
                # Expand vertically to check overlap on the full body column
                y1_exp = pbox[1] - max(1.0 * h, 150.0)
                y2_exp = pbox[3] + max(3.0 * h, 400.0)
                expanded_pbox = [pbox[0], y1_exp, pbox[2], y2_exp]
                
                if _iou(expanded_pbox, ibox) > 0.05:
                    has_overlap = True
                    break
            if not has_overlap:
                # Create a synthetic Person detection matching the suit box
                persons.append({
                    'box': ibox,
                    'confidence': item.get('confidence', 0.8),
                    'raw': {
                        'class_name': 'Person',
                        'bbox': ibox,
                        'confidence': item.get('confidence', 0.8)
                    }
                })

    # initialize person records
    person_records = []
    for i, p in enumerate(persons, start=1):
        record = {
            'person_id': i,
            'person_box': [float(v) for v in p['box']],
            'person_confidence': float(p['confidence']),
            'items_present': {k: False for k in required_ppe},
            # Keep confidence of each PPE class if matched
            'items_confidence': {k: 0.0 for k in required_ppe}
        }
        person_records.append(record)

    # assign ppe items by center-point containment; if multiple persons contain center, choose highest score
    for item in ppe_items:
        bx = item['bbox']
        cx = (bx[0] + bx[2]) / 2.0
        cy = (bx[1] + bx[3]) / 2.0
        item_name = item['class_name']
        item_conf = item.get('confidence', 1.0)
        
        candidates = []
        for pr in person_records:
            pbox = pr['person_box']
            if _contains_expanded(pbox, cx, cy):
                candidates.append(pr)
        if not candidates:
            # Fallback: Find the person with the closest horizontal center alignment
            # who is vertically compatible with the item
            best = None
            best_dist = float('inf')
            for pr in person_records:
                pbox = pr['person_box']
                px_center = (pbox[0] + pbox[2]) / 2.0
                horiz_dist = abs(cx - px_center)
                h = pbox[3] - pbox[1]
                # Vertical compatibility check (generous limits to account for head-only or body-only boxes)
                y1_lim = pbox[1] - max(2.0 * h, 300.0)
                y2_lim = pbox[3] + max(4.0 * h, 600.0)
                if y1_lim <= cy <= y2_lim:
                    # Allow horizontal distance up to 1.5 times person width, or minimum of 200 pixels
                    max_allowed_dist = max(pbox[2] - pbox[0], 200.0) * 1.5
                    if horiz_dist < best_dist and horiz_dist < max_allowed_dist:
                        best_dist = horiz_dist
                        best = pr
            if best is not None:
                best['items_present'][item_name] = True
                best['items_confidence'][item_name] = item_conf
        else:
            # if multiple, choose the one with the best vertical-horizontal alignment score
            best = None
            best_score = -1.0
            for pr in candidates:
                pbox = pr['person_box']
                iou_val = _iou(pbox, bx)
                px_center = (pbox[0] + pbox[2]) / 2.0
                horiz_dist = abs(cx - px_center)
                pw = max(1.0, pbox[2] - pbox[0])
                alignment_score = 1.0 - min(1.0, horiz_dist / pw)
                
                # Combine IoU and alignment (prioritize alignment for vertically stacked boxes)
                score = iou_val + alignment_score * 2.0
                if score > best_score:
                    best_score = score
                    best = pr
            if best is not None:
                best['items_present'][item_name] = True
                best['items_confidence'][item_name] = item_conf

    # flatten records and add standardized flags for the three required items
    out = []
    for pr in person_records:
        items = pr['items_present']
        rec = {
            'person_id': pr['person_id'],
            'person_box': pr['person_box'],
            'person_confidence': pr['person_confidence'],
            'helmet_present': bool(items.get('Hard_hat', False)),
            'ifr_present': bool(items.get('IFR_suit', False)),
            'boots_present': bool(items.get('Safety_boots', False)),
            'items_present': items,
            'items_confidence': pr['items_confidence']
        }
        out.append(rec)

    return out
