import os
import csv
import time
from datetime import datetime
import cv2

class ViolationLogger:
    def __init__(self):
        # Create alerts/ and logs/ subdirectories at the workspace root folder level
        self.base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.logs_dir = os.path.join(self.base_dir, 'logs')
        self.alerts_dir = os.path.join(self.base_dir, 'alerts')
        
        os.makedirs(self.logs_dir, exist_ok=True)
        os.makedirs(self.alerts_dir, exist_ok=True)
        
        self.csv_path = os.path.join(self.logs_dir, 'ppe_events.csv')
        
        # Write CSV header if file doesn't exist
        if not os.path.isfile(self.csv_path):
            with open(self.csv_path, 'w', newline='') as f:
                writer = csv.writer(f)
                writer.writerow(['Timestamp', 'Person ID', 'Helmet', 'IFR Suit', 'Safety Shoes', 'Compliance', 'Confidence'])

    def log_event(self, person_id: int, helmet_secured: bool, suit_secured: bool, shoes_secured: bool, compliance: bool, confidence: float):
        """Appends a single compliance event row to ppe_events.csv."""
        timestamp = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        helmet = "SECURED" if helmet_secured else "MISSING"
        suit = "SECURED" if suit_secured else "MISSING"
        shoes = "SECURED" if shoes_secured else "MISSING"
        compliance_str = "YES" if compliance else "NO"
        
        with open(self.csv_path, 'a', newline='') as f:
            writer = csv.writer(f)
            writer.writerow([timestamp, person_id, helmet, suit, shoes, compliance_str, f"{confidence:.2f}"])

    def save_screenshot(self, frame) -> str:
        """Saves current frame as an alert JPEG at workspace alerts/ folder."""
        timestamp_str = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"violation_{timestamp_str}.jpg"
        save_path = os.path.join(self.alerts_dir, filename)
        cv2.imwrite(save_path, frame)
        return filename
