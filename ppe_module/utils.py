import time
import os
import threading
from typing import List, Dict, Any

class PersonTracker:
    def __init__(self, max_lost_frames=30):
        self.tracks = {}  # track_id -> { 'box': [x1,y1,x2,y2], 'lost_count': 0, 'has_violation': False }
        self.next_id = 1
        self.max_lost_frames = max_lost_frames

    def update(self, person_results: List[Dict[str, Any]]):
        """
        Match detected persons to active tracks using IoU.
        Assigns 'tracked_id' to each person_result.
        """
        updated_tracks = {}
        detections_to_match = list(person_results)
        
        # Sort existing tracks by ID to preserve matching order
        sorted_track_ids = sorted(self.tracks.keys())
        
        for track_id in sorted_track_ids:
            if not detections_to_match:
                break
            track = self.tracks[track_id]
            best_det_idx = -1
            best_iou = 0.3  # minimum IoU threshold
            
            for idx, det in enumerate(detections_to_match):
                iou = self._iou(track['box'], det['person_box'])
                if iou > best_iou:
                    best_iou = iou
                    best_det_idx = idx
            
            if best_det_idx != -1:
                det = detections_to_match.pop(best_det_idx)
                track['box'] = det['person_box']
                track['lost_count'] = 0
                updated_tracks[track_id] = track
                det['tracked_id'] = track_id
        
        # New tracks for unmatched detections
        for det in detections_to_match:
            track_id = self.next_id
            self.next_id += 1
            updated_tracks[track_id] = {
                'box': det['person_box'],
                'lost_count': 0,
                'has_violation': False
            }
            det['tracked_id'] = track_id
            
        # Retain lost tracks for a few frames
        for track_id, track in self.tracks.items():
            if track_id not in updated_tracks:
                track['lost_count'] += 1
                if track['lost_count'] <= self.max_lost_frames:
                    updated_tracks[track_id] = track
                    
        self.tracks = updated_tracks

    def _iou(self, boxA, boxB):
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
        return interArea / float(boxAArea + boxBArea - interArea)


class FPSCalculator:
    def __init__(self, buffer_size=30):
        self.buffer_size = buffer_size
        self.times = []

    def update(self) -> float:
        now = time.time()
        self.times.append(now)
        if len(self.times) > self.buffer_size:
            self.times.pop(0)
        if len(self.times) < 2:
            return 0.0
        duration = self.times[-1] - self.times[0]
        if duration == 0:
            return 0.0
        return (len(self.times) - 1) / duration


_LAST_ALARM = 0.0

def trigger_alarm(alert_wav: str = 'alert.wav', cooldown: float = 5.0):
    """Play an alert sound with cooldown. Matches original sound options."""
    global _LAST_ALARM
    now = time.time()
    if now - _LAST_ALARM < cooldown:
        return False
    _LAST_ALARM = now

    # Search for wav file at root if not absolute path
    if not os.path.isabs(alert_wav):
        # check in current file dir and workspace root
        this_dir = os.path.dirname(os.path.abspath(__file__))
        root_wav = os.path.join(this_dir, '..', alert_wav)
        if os.path.isfile(root_wav):
            alert_wav = root_wav
        elif os.path.isfile(alert_wav):
            alert_wav = os.path.abspath(alert_wav)

    # simpleaudio (non-blocking)
    try:
        import simpleaudio as sa
        if os.path.isfile(alert_wav):
            wave_obj = sa.WaveObject.from_wave_file(alert_wav)
            wave_obj.play()
            return True
    except Exception:
        pass

    # playsound
    try:
        from playsound import playsound
        if os.path.isfile(alert_wav):
            threading.Thread(target=playsound, args=(alert_wav,), daemon=True).start()
            return True
    except Exception:
        pass

    # Windows winsound fallback
    try:
        if os.name == 'nt':
            import winsound
            if os.path.isfile(alert_wav):
                winsound.PlaySound(alert_wav, winsound.SND_FILENAME | winsound.SND_ASYNC)
            else:
                winsound.MessageBeep()
            return True
    except Exception:
        pass

    # Beep
    try:
        print('\a', end='')
        return True
    except Exception:
        return True
