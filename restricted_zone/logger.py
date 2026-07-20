import os
import csv
from datetime import datetime

# Define logs directory and file path
MODULE_DIR = os.path.dirname(os.path.abspath(__file__))
LOGS_DIR = os.path.join(MODULE_DIR, "logs")
LOG_FILE_PATH = os.path.join(LOGS_DIR, "incident_log.csv")

def init_logger():
    """Initializes the logs directory and CSV file if they do not exist."""
    try:
        if not os.path.exists(LOGS_DIR):
            os.makedirs(LOGS_DIR)
            print(f"[LOGGER] Created logs directory: {LOGS_DIR}")
        
        # Check if file exists to determine if headers are needed
        file_exists = os.path.exists(LOG_FILE_PATH)
        
        if not file_exists:
            with open(LOG_FILE_PATH, mode='w', newline='', encoding='utf-8') as f:
                writer = csv.writer(f)
                writer.writerow(["Timestamp", "Event Type", "Severity", "Zone Name"])
            print(f"[LOGGER] Initialized incident log CSV at: {LOG_FILE_PATH}")
    except Exception as e:
        print(f"[LOGGER] Error initializing logger: {e}")

def log_incident(zone_name, event_type="Zone Breach", severity="HIGH"):
    """
    Logs an incident with timestamp, event type, severity, and zone name.
    
    Args:
        zone_name (str): The name of the zone where the breach occurred.
        event_type (str): The type of incident (default: "Zone Breach").
        severity (str): The severity level (default: "HIGH").
    """
    init_logger()  # Ensure directory and file are initialized
    
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    row = [timestamp, event_type, severity, zone_name]
    
    try:
        with open(LOG_FILE_PATH, mode='a', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerow(row)
        print(f"[LOGGER] [ALERT] {timestamp} - Event: {event_type} | Severity: {severity} | Zone: {zone_name}")
        return True
    except Exception as e:
        print(f"[LOGGER] Failed to write incident to log: {e}")
        return False

if __name__ == "__main__":
    # Test logger functionality
    print("Testing industrial logger...")
    log_incident("Zone_A", severity="HIGH")
    log_incident("Zone_B", event_type="Sensor Offline", severity="MEDIUM")
