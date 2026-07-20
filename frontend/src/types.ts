export interface Incident {
  id: string;
  timestamp: string;
  type: 'ppe_violation' | 'fire_detected' | 'smoke_detected' | 'zone_intrusion';
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  workerId: string;
  screenshot?: string;
  status: 'open' | 'acknowledged' | 'resolved';
}

export interface SystemStats {
  gpuTemp: number;
  gpuUsage: number;
  fps: number;
  uptime: string;
  cameraConnected: boolean;
}

export interface SafetyStats {
  workersDetected: number;
  complianceRate: number;
  violationsCount: number;
  zoneBreaches: number;
  fireEvents: number;
  safetyScore: number;
}

export interface SystemSettings {
  cameraSource: string;
  confThresh: number;
  enablePPE: boolean;
  enableFire: boolean;
  enableZone: boolean;
  enableAudio: boolean;
  enableScreenshots: boolean;
  autoReport: boolean;
}
