import { useState, useEffect, useRef } from 'react';
import type { Incident, SystemStats, SafetyStats, SystemSettings } from './types';
import { DashboardPage } from './pages/DashboardPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { 
  ShieldCheck, 
  LayoutDashboard, 
  Video, 
  AlertOctagon, 
  BarChart3, 
  FileText, 
  Settings, 
  HelpCircle,
  Bell,
  Flame,
  FlaskConical
} from 'lucide-react';

const INITIAL_SETTINGS: SystemSettings = {
  cameraSource: '0',
  confThresh: 0.5,
  enablePPE: true,
  enableFire: true,
  enableZone: true,
  enableAudio: true,
  enableScreenshots: true,
  autoReport: false
};

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [activeMode, setActiveMode] = useState<'ppe' | 'fire' | 'zone' | 'all'>('all');
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_SETTINGS);
  
  // Real-time metrics states
  const [sysStats, setSysStats] = useState<SystemStats>({
    gpuTemp: 52,
    gpuUsage: 18,
    fps: 0,
    uptime: '00:00:00',
    cameraConnected: false
  });

  const [safetyStats, setSafetyStats] = useState<SafetyStats>({
    workersDetected: 1,
    complianceRate: 100,
    violationsCount: 0,
    zoneBreaches: 0,
    fireEvents: 0,
    safetyScore: 100
  });

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [toasts, setToasts] = useState<{ id: string; title: string; desc: string; type: string }[]>([]);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Play alert beep sound
  const playAlertSound = () => {
    if (!settings.enableAudio) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      console.warn("Audio Context blocked or unsupported:", e);
    }
  };

  // Speak the alert description using Web Speech API
  const speakAlert = (desc: string) => {
    if (!settings.enableAudio) return;
    try {
      window.speechSynthesis.cancel(); // cancel any active speaking to prevent voice backlog
      const utterance = new SpeechSynthesisUtterance(desc);
      utterance.rate = 1.05; // slightly faster rate for safety announcements
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn("Speech Synthesis blocked or unsupported:", e);
    }
  };

  // Helper to construct fully qualified screenshot URLs
  const getScreenshotUrl = (path?: string) => {
    if (!path) return '';
    if (path.startsWith('/alerts')) {
      return `http://localhost:8000${path}`;
    }
    return path;
  };

  // Toast notifier
  const addToast = (title: string, desc: string, type: string) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, title, desc, type }]);
    playAlertSound();
    speakAlert(desc);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Uptime Timer
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const diff = Date.now() - start;
      const hours = Math.floor(diff / 3600000).toString().padStart(2, '0');
      const mins = Math.floor((diff % 3600000) / 60000).toString().padStart(2, '0');
      const secs = Math.floor((diff % 60000) / 1000).toString().padStart(2, '0');
      setSysStats(prev => ({ ...prev, uptime: `${hours}:${mins}:${secs}` }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Mode change post route to FastAPI
  const handleModeChange = async (mode: 'ppe' | 'fire' | 'zone' | 'all') => {
    setActiveMode(mode);
    if (backendConnected) {
      try {
        await fetch('http://localhost:8000/monitoring/mode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode })
        });
      } catch (e) {
        console.error("Failed to post mode change:", e);
      }
    }
  };

  // WebSocket Live Hook & Backend Polling
  useEffect(() => {
    const connectWS = () => {
      const ws = new WebSocket('ws://localhost:8000/ws');
      wsRef.current = ws;

      ws.onopen = () => {
        setBackendConnected(true);
        setSysStats(prev => ({ ...prev, cameraConnected: true }));
        addToast("COMMAND SERVER CONNECTED", "Live feed and active models linked successfully.", "success");
        
        // Fetch existing active incidents on connection to sync state
        fetch('http://localhost:8000/incidents')
          .then(res => res.json())
          .then(data => {
            if (Array.isArray(data)) {
              const mapped = data.map((inc: any) => ({
                id: inc.id,
                timestamp: inc.timestamp,
                type: inc.incident_type,
                description: inc.description,
                severity: inc.severity,
                workerId: inc.worker_id,
                status: inc.status,
                screenshot: inc.screenshot
              }));
              setIncidents(mapped);
            }
          })
          .catch(err => console.error("Failed to fetch initial incidents:", err));

        // Fetch initial settings from backend
        fetch('http://localhost:8000/settings')
          .then(res => res.json())
          .then(setts => {
            if (setts && typeof setts === 'object') {
              setSettings(prev => ({
                ...prev,
                cameraSource: setts.cameraSource ?? prev.cameraSource,
                confThresh: setts.confThresh ?? prev.confThresh,
                enablePPE: setts.enablePPE ?? prev.enablePPE,
                enableFire: setts.enableFire ?? prev.enableFire,
                enableZone: setts.enableZone ?? prev.enableZone,
                enableAudio: setts.enableAudio ?? prev.enableAudio,
                enableScreenshots: setts.enableScreenshots ?? prev.enableScreenshots,
                autoReport: setts.autoReport ?? prev.autoReport
              }));
            }
          })
          .catch(err => console.error("Failed to fetch initial settings:", err));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // Handle telemetry stats updates
          if (data.type === 'telemetry') {
            setSysStats(prev => ({
              ...prev,
              fps: data.fps,
              gpuTemp: data.gpu_temp,
              gpuUsage: data.gpu_usage
            }));
            
            setSafetyStats({
              workersDetected: data.workers_detected,
              complianceRate: data.compliance_rate,
              violationsCount: data.violations_count,
              zoneBreaches: data.zone_breaches,
              fireEvents: data.fire_events,
              safetyScore: data.safety_score
            });
          }

          // Handle incoming alert incident events
          if (data.type === 'incident') {
            const newInc: Incident = {
              id: data.id,
              timestamp: data.timestamp,
              type: data.incident_type,
              description: data.description,
              severity: data.severity,
              workerId: data.worker_id,
              status: 'open',
              screenshot: data.screenshot
            };

            setIncidents(prev => [newInc, ...prev]);
            addToast(`ALERT: ${data.incident_type.replace('_', ' ').toUpperCase()}`, data.description, data.severity);
          }
        } catch (e) {
          console.error("WS parse error:", e);
        }
      };

      ws.onclose = () => {
        setBackendConnected(false);
        setSysStats(prev => ({ ...prev, cameraConnected: false }));
        wsRef.current = null;
        setTimeout(connectWS, 4000); // Reconnect loop
      };
    };

    connectWS();
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // Offline Simulation engine
  useEffect(() => {
    if (backendConnected) return;

    // Set initial mock data if offline
    setSafetyStats({
      workersDetected: 1,
      complianceRate: 100,
      violationsCount: 0,
      zoneBreaches: 0,
      fireEvents: 0,
      safetyScore: 100
    });

    const simulator = setInterval(() => {
      // Pick random simulated event
      const chance = Math.random();
      
      let type: Incident['type'] = 'ppe_violation';
      let description = '';
      let severity: Incident['severity'] = 'low';
      let workerId = Math.floor(Math.random() * 5 + 1).toString();
      let screenshot = '';

      if (chance < 0.4 && settings.enablePPE && (activeMode === 'ppe' || activeMode === 'all')) {
        type = 'ppe_violation';
        const missing = Math.random() > 0.5 ? 'Hard Hat' : 'IFR Suit';
        description = `Worker #${workerId} Missing ${missing}`;
        severity = 'medium';
      } else if (chance < 0.7 && settings.enableZone && (activeMode === 'zone' || activeMode === 'all')) {
        type = 'zone_intrusion';
        description = `Restricted Intrusion Zone Breach: Worker #${workerId}`;
        severity = 'high';
      } else if (chance < 0.85 && settings.enableFire && (activeMode === 'fire' || activeMode === 'all')) {
        type = 'fire_detected';
        description = `Thermal Detector Flag: Fire Signal in Boiler House`;
        severity = 'critical';
        workerId = 'N/A';
      } else {
        return; // No event this tick
      }

      // Add simulated incident
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const id = Math.random().toString(36).substr(2, 9);
      
      const newInc: Incident = {
        id,
        timestamp: timeStr,
        type,
        description,
        severity,
        workerId,
        status: 'open',
        screenshot: screenshot || undefined
      };

      setIncidents(prev => [newInc, ...prev]);
      addToast(`ALERT: ${type.replace('_', ' ').toUpperCase()}`, description, severity);

      // Recalculate Mock Safety Stats
      setSafetyStats(prev => {
        let vCount = prev.violationsCount;
        let zBreach = prev.zoneBreaches;
        let fEvent = prev.fireEvents;

        if (type === 'ppe_violation') {
          vCount += 1;
        } else if (type === 'zone_intrusion') {
          zBreach += 1;
        } else if (type === 'fire_detected') {
          fEvent += 1;
        }

        const penalty = vCount * 5 + zBreach * 10 + fEvent * 20;
        const newScore = Math.max(0, 100 - penalty);
        const newCompliance = vCount > 0 ? Math.max(70, 100 - vCount * 8) : 100;

        return {
          workersDetected: prev.workersDetected,
          complianceRate: newCompliance,
          violationsCount: vCount,
          zoneBreaches: zBreach,
          fireEvents: fEvent,
          safetyScore: newScore
        };
      });

    }, 12000); // Simulated alert trigger cycle

    return () => clearInterval(simulator);
  }, [backendConnected, settings, activeMode]);

  // Actions: Acknowledge & Resolve alerts
  const handleAcknowledge = (id: string) => {
    setIncidents(prev => prev.map(inc => inc.id === id ? { ...inc, status: 'acknowledged' } : inc));
    addToast("SYSTEM ACKNOWLEDGED", `Incident status updated for alert reference.`, "info");
    
    if (backendConnected) {
      fetch(`http://localhost:8000/incidents/acknowledge/${id}`, { method: 'POST' });
    }
  };

  const handleAcknowledgeAll = () => {
    const openIncidents = incidents.filter(inc => inc.status === 'open');
    if (openIncidents.length === 0) return;

    setIncidents(prev => prev.map(inc => inc.status === 'open' ? { ...inc, status: 'acknowledged' } : inc));
    addToast("ALL INCIDENTS ACKNOWLEDGED", `${openIncidents.length} alarms acknowledged.`, "info");

    if (backendConnected) {
      fetch('http://localhost:8000/incidents/acknowledge/all', { method: 'POST' }).catch(err => {
        console.error("Failed to post acknowledge all:", err);
      });
    }
  };

  const handleResolve = (id: string) => {
    const inc = incidents.find(i => i.id === id);
    setIncidents(prev => prev.filter(i => i.id !== id));
    addToast("INCIDENT RESOLVED", `Hazard threat cleared successfully.`, "success");

    if (inc) {
      setSafetyStats(prev => {
        const nextVCount = inc.type === 'ppe_violation' ? Math.max(0, prev.violationsCount - 1) : prev.violationsCount;
        const nextZBreach = inc.type === 'zone_intrusion' ? Math.max(0, prev.zoneBreaches - 1) : prev.zoneBreaches;
        const nextFEvent = (inc.type === 'fire_detected' || inc.type === 'smoke_detected') ? Math.max(0, prev.fireEvents - 1) : prev.fireEvents;

        const penalty = nextVCount * 5 + nextZBreach * 10 + nextFEvent * 20;
        const nextScore = Math.max(0, 100 - penalty);

        return {
          workersDetected: prev.workersDetected,
          complianceRate: nextVCount > 0 ? Math.max(70, 100 - nextVCount * 8) : 100,
          violationsCount: nextVCount,
          zoneBreaches: nextZBreach,
          fireEvents: nextFEvent,
          safetyScore: nextScore
        };
      });
    }

    if (backendConnected) {
      fetch(`http://localhost:8000/incidents/resolve/${id}`, { method: 'POST' });
    }
  };

  const handleResolveAll = () => {
    setIncidents([]);
    setSafetyStats({
      workersDetected: 0,
      complianceRate: 100,
      violationsCount: 0,
      zoneBreaches: 0,
      fireEvents: 0,
      safetyScore: 100
    });
    
    addToast("ALL INCIDENTS RESOLVED", `Threat logs cleared and safety score restored to 100.`, "success");
    
    if (backendConnected) {
      fetch('http://localhost:8000/incidents/resolve/all', { method: 'POST' }).catch(err => {
        console.error("Failed to post resolve all:", err);
      });
    }
  };

  const handleSettingsChange = (newSettings: SystemSettings) => {
    setSettings(newSettings);
    if (backendConnected) {
      fetch('http://localhost:8000/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: newSettings })
      }).catch(err => {
        console.error("Failed to sync settings with backend:", err);
      });
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-brand-bg text-brand-text font-sans">
      
      {/* System Header */}
      <header className="bg-brand-header h-16 px-6 flex items-center justify-between text-white select-none z-20 shadow-subtle shrink-0">
        <div className="flex items-center space-x-3">
          {/* IOCL logo image */}
          <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center border border-white shrink-0 bg-white shadow-sm">
            <img src="/indianoilogo.jpg" alt="IOCL Logo" className="w-full h-full object-contain" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-sans font-black tracking-wider text-white leading-none uppercase">Indian Oil Corporation Limited</span>
            <span className="text-[9px] font-sans text-gray-300 mt-1.5 uppercase font-medium">AI-Based Industrial Safety Monitoring System</span>
          </div>
        </div>

        {/* Clean Operator HUD: Just System Time & Logout */}
        <div className="flex items-center space-x-6 text-[10px] font-sans text-gray-200">
          <div className="flex flex-col text-right">
            <span className="text-[8px] text-gray-400 font-bold uppercase">SYSTEM TIME</span>
            <span className="text-white font-bold font-mono">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>

          <button 
            onClick={() => addToast("LOGOUT TRIGGERED", "Operator logging off session.", "info")}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-[3px] text-[9px] font-bold tracking-wider uppercase transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Under-Header Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Navigation */}
        <aside className="w-56 bg-white border-r border-brand-border flex flex-col z-10 shrink-0">
          {/* Navigation Tabs */}
          <nav className="flex-1 py-4 space-y-px overflow-y-auto">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'live-all', label: 'Live Monitoring', icon: Video, tab: 'live', mode: 'all' },
              { id: 'live-ppe', label: 'PPE Compliance', icon: ShieldCheck, tab: 'live', mode: 'ppe' },
              { id: 'live-fire', label: 'Fire & Smoke', icon: Flame, tab: 'live', mode: 'fire' },
              { id: 'live-zone', label: 'Restricted Zone', icon: AlertOctagon, tab: 'live', mode: 'zone' },
              { id: 'incidents', label: 'Incidents', icon: AlertOctagon, tab: 'incidents' },
              { id: 'reports', label: 'Reports', icon: FileText, tab: 'reports' },
              { id: 'analytics', label: 'Analytics', icon: BarChart3, tab: 'analytics' },
              { id: 'playground', label: 'Model Playground', icon: FlaskConical, tab: 'playground' },
              { id: 'settings', label: 'Settings', icon: Settings, tab: 'settings' },
              { id: 'about', label: 'About', icon: HelpCircle, tab: 'about' }
            ].map(item => {
              const Icon = item.icon;
              const isSelected = item.mode 
                ? (activeTab === item.tab && activeMode === item.mode) 
                : (activeTab === (item.tab || item.id));
              
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.tab || item.id);
                    if (item.mode) {
                      handleModeChange(item.mode as 'ppe' | 'fire' | 'zone' | 'all');
                    }
                  }}
                  className={`w-full flex items-center space-x-3 px-4 py-3 font-sans text-xs text-left transition-all duration-150 border-l-4 rounded-none cursor-pointer ${
                    isSelected
                      ? 'border-accent-ioclOrange bg-brand-bg text-accent-ioclOrange font-bold'
                      : 'border-transparent text-brand-textSec hover:bg-brand-bg/40 hover:text-brand-text'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-accent-ioclOrange' : 'text-brand-textSec'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Console Workspace */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          {/* Scrollable workspace viewport */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === 'dashboard' && (
              <DashboardPage stats={safetyStats} incidents={incidents} onNavigate={setActiveTab} />
            )}
            {activeTab === 'live' && (
              <LiveMonitoringPage 
                settings={settings} 
                activeMode={activeMode} 
                onModeChange={handleModeChange} 
                incidents={incidents}
                onAcknowledge={handleAcknowledge}
                onAcknowledgeAll={handleAcknowledgeAll}
                onResolve={handleResolve}
                onResolveAll={handleResolveAll}
                backendConnected={backendConnected}
                fps={sysStats.fps}
              />
            )}
            {activeTab === 'incidents' && (
              <div className="glass-panel p-6 rounded-[4px] space-y-6">
                <div className="pb-3 border-b border-brand-border mb-3 flex justify-between items-center font-sans text-xs font-bold text-brand-text">
                  <span>HISTORICAL HAZARD LOG</span>
                  <div className="flex items-center space-x-2">
                    {incidents.some(inc => inc.status === 'open') && (
                      <button 
                        onClick={handleAcknowledgeAll}
                        className="px-2.5 py-1 bg-accent-ioclOrange hover:bg-orange-600 text-white rounded-[3px] text-[10px] font-sans font-bold transition cursor-pointer border-none uppercase shadow-sm select-none mr-2"
                      >
                        Acknowledge All Open
                      </button>
                    )}
                    {(incidents.length > 0 || safetyStats.safetyScore < 100) && (
                      <button 
                        onClick={handleResolveAll}
                        className="px-2.5 py-1 bg-accent-green hover:bg-green-700 text-white rounded-[3px] text-[10px] font-sans font-bold transition cursor-pointer border-none uppercase shadow-sm select-none"
                      >
                        Resolve All / Sync Status
                      </button>
                    )}
                    <span className="text-brand-textSec ml-2">{incidents.length} EVENTS REGISTERED</span>
                  </div>
                </div>
                
                {incidents.length === 0 ? (
                  <div className="text-center py-12 text-brand-textSec text-xs font-sans">
                    No registered incidents.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {incidents.map((inc, index) => (
                      <div key={inc.id} className={`glass-card p-4 rounded-[4px] border border-brand-border flex items-center justify-between gap-4 ${
                        index % 2 === 0 ? 'bg-white' : 'bg-brand-bg'
                      }`}>
                        <div className="flex items-center space-x-4 min-w-0 flex-1">
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            inc.severity === 'critical' ? 'bg-accent-red' : 
                            inc.severity === 'high' ? 'bg-accent-amber' : 'bg-accent-blue'
                          }`} />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-sans font-bold text-brand-text truncate">{inc.description}</div>
                            <div className="text-[10px] text-brand-textSec font-mono mt-1">
                              Timestamp: {inc.timestamp} | Severity: {inc.severity.toUpperCase()} | Worker: #{inc.workerId}
                            </div>
                          </div>
                          
                          {inc.screenshot && (
                            <div 
                              className="relative group cursor-pointer overflow-hidden rounded-[3px] border border-brand-border h-12 w-20 shrink-0 select-none shadow-sm"
                              onClick={() => setLightboxImage(getScreenshotUrl(inc.screenshot))}
                              title="Click to view full screenshot"
                            >
                              <img 
                                src={getScreenshotUrl(inc.screenshot)} 
                                alt="Rule Violation Screenshot" 
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = '/indianoilogo.jpg';
                                }}
                              />
                              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                                <span className="text-[8px] text-white font-bold tracking-wider uppercase bg-black/60 px-1.5 py-0.5 rounded-[2px]">View</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Display acknowledgment resolve triggers */}
                        <div className="flex items-center space-x-2 shrink-0">
                          {inc.status === 'open' && (
                            <button 
                              onClick={() => handleAcknowledge(inc.id)} 
                              className="px-3 py-1 bg-white hover:bg-brand-bg border border-brand-border text-brand-text rounded-[3px] text-[10px] font-sans font-bold transition cursor-pointer"
                            >
                              ACKNOWLEDGE
                            </button>
                          )}
                          <button 
                            onClick={() => handleResolve(inc.id)} 
                            className="px-3 py-1 bg-accent-green hover:bg-green-700 text-white rounded-[3px] text-[10px] font-sans font-bold transition cursor-pointer border-none"
                          >
                            RESOLVE
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {activeTab === 'analytics' && (
              <AnalyticsPage incidents={incidents} />
            )}
            {activeTab === 'reports' && (
              <ReportsPage 
                incidents={incidents} 
                complianceRate={safetyStats.complianceRate}
              />
            )}
            {activeTab === 'playground' && <PlaygroundPage />}
            {activeTab === 'settings' && (
              <SettingsPage settings={settings} onSettingsChange={handleSettingsChange} />
            )}
            {activeTab === 'about' && <AboutPage />}
          </div>
        </main>
      </div>

      {/* Floating hazard notification toasts overlay (bottom right) */}
      <div className="fixed bottom-6 right-6 z-50 space-y-3 max-w-sm pointer-events-none">
        {toasts.map(t => (
          <div 
            key={t.id} 
            className={`p-4 shadow-subtle flex items-start space-x-3 pointer-events-auto animate-slide-in rounded-[4px] bg-white border border-brand-border border-l-4 ${
              t.type === 'success' ? 'border-l-accent-green' :
              t.type === 'critical' ? 'border-l-accent-red' :
              t.type === 'high' ? 'border-l-accent-amber' :
              'border-l-accent-ioclOrange'
            }`}
          >
            {t.type === 'critical' ? (
              <Flame className="h-5 w-5 text-accent-red animate-pulse mt-0.5" />
            ) : t.type === 'high' ? (
              <AlertOctagon className="h-5 w-5 text-accent-amber mt-0.5" />
            ) : (
              <Bell className="h-5 w-5 text-accent-ioclOrange mt-0.5" />
            )}
            <div className="flex-1">
              <div className="text-xs font-sans font-bold leading-none tracking-wide text-brand-text">{t.title}</div>
              <div className="text-[10px] font-sans text-brand-textSec mt-1.5">{t.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Screenshot Lightbox Modal */}
      {lightboxImage && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs transition-opacity duration-200"
          onClick={() => setLightboxImage(null)}
        >
          <style>{`
            @keyframes modalZoomIn {
              from { opacity: 0; transform: scale(0.95); }
              to { opacity: 1; transform: scale(1); }
            }
            .modal-content {
              animation: modalZoomIn 0.2s ease-out forwards;
            }
          `}</style>
          <div 
            className="relative max-w-4xl max-h-[85vh] p-2 bg-white rounded-[4px] shadow-2xl border border-brand-border modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <img 
              src={lightboxImage} 
              alt="Violation Breach Screenshot" 
              className="max-w-full max-h-[80vh] object-contain rounded-[2px]" 
            />
            <button 
              className="absolute -top-3 -right-3 bg-accent-red hover:bg-red-700 text-white rounded-full w-7 h-7 flex items-center justify-center border border-white/20 cursor-pointer shadow-md transition-colors"
              onClick={() => setLightboxImage(null)}
              title="Close"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
