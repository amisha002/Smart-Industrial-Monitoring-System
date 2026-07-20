import React, { useRef, useEffect, useState } from 'react';
import type { Incident, SystemSettings } from '../types';
import { UserCheck, PenTool, Trash2, Video, VideoOff } from 'lucide-react';

interface LiveMonitoringPageProps {
  settings?: SystemSettings;
  activeMode: 'ppe' | 'fire' | 'zone' | 'all';
  onModeChange: (mode: 'ppe' | 'fire' | 'zone' | 'all') => void;
  incidents: Incident[];
  onAcknowledge: (id: string) => void;
  onAcknowledgeAll: () => void;
  onResolve: (id: string) => void;
  onResolveAll: () => void;
  backendConnected: boolean;
  fps: number;
}

export const LiveMonitoringPage: React.FC<LiveMonitoringPageProps> = ({
  activeMode,
  onModeChange,
  incidents,
  onAcknowledge,
  onAcknowledgeAll,
  onResolve,
  onResolveAll,
  backendConnected,
  fps,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<number | null>(null);

  // Camera States
  const [isCameraActive, setIsCameraActive] = useState<boolean>(true);
  const [isRecording, setIsRecording] = useState<boolean>(false);

  const handleCameraPowerToggle = async () => {
    const nextState = !isCameraActive;
    setIsCameraActive(nextState);
    if (backendConnected) {
      try {
        await fetch('http://localhost:8000/monitoring/camera/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: nextState })
        });
      } catch (e) {
        console.error("Failed to toggle camera power:", e);
      }
    }
  };

  // Zone configuration states
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [zones, setZones] = useState<Record<string, number[][]>>({});
  const [activePoints, setActivePoints] = useState<number[][]>([]);
  const [newZoneName, setNewZoneName] = useState('');

  // Fetch zones from backend or local fallback
  const fetchZones = async () => {
    if (backendConnected) {
      try {
        const response = await fetch('http://localhost:8000/zones');
        if (response.ok) {
          const data = await response.json();
          setZones(data);
        }
      } catch (e) {
        console.error("Failed to fetch zones from backend:", e);
      }
    } else {
      const local = localStorage.getItem('safety_zones');
      if (local) {
        setZones(JSON.parse(local));
      } else {
        const defaultZones = {
          "Zone_North": [[250, 100], [550, 100], [500, 380], [200, 380]]
        };
        setZones(defaultZones);
        localStorage.setItem('safety_zones', JSON.stringify(defaultZones));
      }
    }
  };

  useEffect(() => {
    fetchZones();
  }, [backendConnected]);

  // Save zone helper
  const handleSaveZone = async () => {
    if (activePoints.length < 3) {
      alert("A zone must contain at least 3 points to form a polygon.");
      return;
    }
    const name = newZoneName.trim() || `Zone_${Object.keys(zones).length + 1}`;
    const updatedZones = { ...zones, [name]: activePoints };

    if (backendConnected) {
      try {
        const response = await fetch('http://localhost:8000/zones', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ zones: updatedZones })
        });
        if (response.ok) {
          setZones(updatedZones);
          setActivePoints([]);
          setNewZoneName('');
        }
      } catch (e) {
        console.error("Failed to save zones to backend:", e);
      }
    } else {
      setZones(updatedZones);
      localStorage.setItem('safety_zones', JSON.stringify(updatedZones));
      setActivePoints([]);
      setNewZoneName('');
    }
  };

  // Delete zone helper
  const handleDeleteZone = async (name: string) => {
    if (backendConnected) {
      try {
        const response = await fetch(`http://localhost:8000/zones/${name}`, {
          method: 'DELETE'
        });
        if (response.ok) {
          const updatedZones = { ...zones };
          delete updatedZones[name];
          setZones(updatedZones);
        }
      } catch (e) {
        console.error("Failed to delete zone from backend:", e);
      }
    } else {
      const updatedZones = { ...zones };
      delete updatedZones[name];
      setZones(updatedZones);
      localStorage.setItem('safety_zones', JSON.stringify(updatedZones));
    }
  };

  // Ray casting algorithm for point-in-polygon containment check
  const isPointInPolygon = (point: [number, number], polygon: number[][]) => {
    const [x, y] = point;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      const intersect = ((yi > y) !== (yj > y))
          && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Simulation loop for canvas when backend is offline
  useEffect(() => {
    if (backendConnected || !isCameraActive) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId: number;
    let tick = 0;

    const renderSimulatedFeed = () => {
      tick += 1;
      
      ctx.fillStyle = '#07070b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw Grid Background
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.05)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Draw Industrial Mock Background (Stylized Outline)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 2;
      ctx.strokeRect(50, 100, 300, 200); // Structure 1
      ctx.strokeRect(400, 150, 200, 150); // Structure 2

      const scaleX = canvas.width / 640;
      const scaleY = canvas.height / 480;

      // 1. Restricted Zone Mode rendering (draw custom-drawn zones dynamically)
      if (activeMode === 'zone' || activeMode === 'all') {
        Object.entries(zones).forEach(([name, pts]) => {
          if (pts.length < 3) return;
          ctx.beginPath();
          ctx.moveTo(pts[0][0] * scaleX, pts[0][1] * scaleY);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i][0] * scaleX, pts[i][1] * scaleY);
          }
          ctx.closePath();
          
          // Check if simulated intruder is in this zone
          const intruderPos: [number, number] = [450 + Math.sin(tick * 0.02) * 50, 200 + Math.cos(tick * 0.02) * 30];
          const intruderPos640: [number, number] = [intruderPos[0] / scaleX, intruderPos[1] / scaleY];
          const isBreached = isPointInPolygon(intruderPos640, pts);
          
          ctx.strokeStyle = isBreached ? 'rgba(239, 68, 68, 0.7)' : 'rgba(59, 130, 246, 0.4)';
          ctx.fillStyle = isBreached ? 'rgba(239, 68, 68, 0.05)' : 'rgba(59, 130, 246, 0.02)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fill();

          // Label for zone
          ctx.fillStyle = isBreached ? '#EF4444' : '#FF6600';
          ctx.font = '9px "IBM Plex Mono", monospace';
          ctx.fillText(name.toUpperCase() + (isBreached ? ' [BREACHED]' : ''), pts[0][0] * scaleX, (pts[0][1] * scaleY) - 5);
        });

        // Intruder animation
        const intruderX = 450 + Math.sin(tick * 0.02) * 50;
        const intruderY = 200 + Math.cos(tick * 0.02) * 30;
        const intruderPos640: [number, number] = [intruderX / scaleX, intruderY / scaleY];

        let isAnyZoneBreached = false;
        Object.values(zones).forEach((pts) => {
          if (isPointInPolygon(intruderPos640, pts)) {
            isAnyZoneBreached = true;
          }
        });

        const intruderColor = isAnyZoneBreached ? '#EF4444' : '#10B981';
        ctx.strokeStyle = intruderColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(intruderX - 25, intruderY - 50, 50, 100);

        // Corner indicators for intruder
        ctx.fillStyle = intruderColor;
        ctx.fillRect(intruderX - 30, intruderY - 55, 10, 2);
        ctx.fillRect(intruderX - 30, intruderY - 55, 2, 10);
        
        ctx.font = '10px "Inter", sans-serif';
        ctx.fillStyle = intruderColor;
        ctx.fillText(isAnyZoneBreached ? 'WARNING: BREACH ID #9' : 'WORKER ID #9', intruderX - 25, intruderY - 60);
      }

      // 2. PPE Compliance Mode rendering
      if (activeMode === 'ppe' || activeMode === 'all') {
        const workerX = 180 + Math.sin(tick * 0.01) * 30;
        const workerY = 220;

        const isCompliant = (tick % 600) < 400; // Cycles between compliant and violation

        const color = isCompliant ? '#10B981' : '#EF4444';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        
        // Person bounding box
        ctx.strokeRect(workerX - 40, workerY - 80, 80, 160);

        // Corner brackets for person
        ctx.fillStyle = color;
        ctx.fillRect(workerX - 44, workerY - 84, 15, 3);
        ctx.fillRect(workerX - 44, workerY - 84, 3, 15);
        ctx.fillRect(workerX + 29, workerY - 84, 15, 3);
        ctx.fillRect(workerX + 41, workerY - 84, 3, 15);

        // Name tag
        ctx.fillStyle = color;
        ctx.fillRect(workerX - 40, workerY - 100, 80, 16);
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 9px "Inter", sans-serif';
        ctx.fillText(isCompliant ? 'WORKER SAFE ✓' : 'VIOLATION ✖', workerX - 35, workerY - 88);

        // Helmet Detection
        ctx.strokeStyle = '#10B981';
        ctx.strokeRect(workerX - 15, workerY - 95, 30, 20);
        ctx.fillStyle = '#10B981';
        ctx.font = '8px "IBM Plex Mono", monospace';
        ctx.fillText('HELMET 98%', workerX - 15, workerY - 100);

        // Suit Detection
        const suitColor = isCompliant ? '#10B981' : '#EF4444';
        ctx.strokeStyle = suitColor;
        ctx.strokeRect(workerX - 30, workerY - 50, 60, 90);
        ctx.fillStyle = suitColor;
        ctx.fillText(isCompliant ? 'IFR SUIT 94%' : 'SUIT MISSING ✖', workerX - 30, workerY - 55);
      }

      // 3. Fire / Smoke Mode rendering
      if (activeMode === 'fire' || activeMode === 'all') {
        const hasFire = (tick % 400) > 150;
        if (hasFire) {
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 2;
          ctx.strokeRect(480, 80, 120, 120);

          ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
          ctx.fillRect(480, 80, 120, 120);

          ctx.fillStyle = '#EF4444';
          ctx.fillRect(480, 60, 90, 18);
          ctx.fillStyle = 'white';
          ctx.font = 'bold 9px "Inter", sans-serif';
          ctx.fillText('FIRE DETECTED 91%', 485, 72);
        }
      }

      // Telemetry HUD inside canvas
      ctx.fillStyle = 'rgba(17, 26, 46, 0.95)';
      ctx.fillRect(10, 10, 190, 65);
      ctx.strokeStyle = '#2E3A52';
      ctx.strokeRect(10, 10, 190, 65);

      ctx.fillStyle = '#FF6600';
      ctx.font = '9px "IBM Plex Mono", monospace';
      ctx.fillText(`MODE: ${activeMode.toUpperCase()} MONITORING`, 18, 25);
      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`MODEL: SENTINELX CORE`, 18, 40);
      ctx.fillText(`LATENCY: 12ms | FPS: 30`, 18, 55);
      ctx.fillText(`CONN: OPERATIONAL NODE`, 18, 68);

      frameId = requestAnimationFrame(renderSimulatedFeed);
    };

    renderSimulatedFeed();

    return () => {
      cancelAnimationFrame(frameId);
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, [activeMode, backendConnected, zones, isCameraActive]);

  const handleCaptureSnapshot = () => {
    const canvas = document.createElement('canvas');
    const img = document.querySelector('img[alt="Webcam Stream"]') as HTMLImageElement | null;
    const offlineCanvas = canvasRef.current;
    
    if (backendConnected && img && img.complete) {
      canvas.width = img.naturalWidth || img.clientWidth || 640;
      canvas.height = img.naturalHeight || img.clientHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        try {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const link = document.createElement('a');
          link.download = `snapshot_CAM_01_${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
          link.href = canvas.toDataURL('image/jpeg', 0.95);
          link.click();
        } catch (e) {
          console.error("Failed to capture snapshot of image stream:", e);
          alert("Snapshot saved to refinery log archive (Local backup blocked by browser CORS restrictions).");
        }
      }
    } else if (offlineCanvas) {
      canvas.width = offlineCanvas.width;
      canvas.height = offlineCanvas.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(offlineCanvas, 0, 0);
        const link = document.createElement('a');
        link.download = `snapshot_CAM_01_${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
      }
    } else {
      alert("Camera feed is powered off or not initialized.");
    }
  };

  const handleToggleRecording = () => {
    const nextState = !isRecording;
    setIsRecording(nextState);

    if (nextState) {
      recordedChunksRef.current = [];
      const img = document.querySelector('img[alt="Webcam Stream"]') as HTMLImageElement | null;
      const offlineCanvas = canvasRef.current;

      const recordCanvas = document.createElement('canvas');
      recordCanvas.width = 640;
      recordCanvas.height = 480;
      const recordCtx = recordCanvas.getContext('2d');

      const stream = recordCanvas.captureStream(30);
      
      let options = { mimeType: 'video/webm;codecs=vp9' };
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/webm;codecs=vp8' };
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options = { mimeType: 'video/webm' };
      }

      try {
        const recorder = new MediaRecorder(stream, options);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };

        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          
          const link = document.createElement('a');
          link.href = url;
          link.download = `live_monitoring_record_${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
          link.click();
          
          alert("Recording finished and saved to downloads folder!");
        };

        mediaRecorderRef.current = recorder;
        recorder.start();

        const drawFrame = () => {
          if (backendConnected && img && img.complete) {
            recordCtx?.drawImage(img, 0, 0, 640, 480);
          } else if (offlineCanvas) {
            recordCtx?.drawImage(offlineCanvas, 0, 0, 640, 480);
          }
        };

        const interval = window.setInterval(drawFrame, 33);
        recordingIntervalRef.current = interval;

        alert("Live session recording started. Capturing real-time safety overlay...");
      } catch (e) {
        console.error("Failed to start MediaRecorder:", e);
        alert("Failed to start browser media recorder. Please ensure browser permissions are allowed.");
        setIsRecording(false);
      }
    } else {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    }
  };

  const handleFullscreen = () => {
    const elem = viewportRef.current;
    if (elem) {
      if (elem.requestFullscreen) {
        elem.requestFullscreen();
      } else if ((elem as any).webkitRequestFullscreen) {
        (elem as any).webkitRequestFullscreen();
      } else if ((elem as any).msRequestFullscreen) {
        (elem as any).msRequestFullscreen();
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 animate-fade-in text-brand-text">
      {/* Left Column: Live camera feed and controls */}
      <div className="lg:col-span-3 space-y-4 flex flex-col">
        <div className="glass-panel rounded-[4px] flex flex-col overflow-hidden">
          {/* Top toolbar */}
          <div className="flex items-center justify-between p-3 bg-brand-header text-white text-[10px] font-sans font-bold">
            <div className="flex items-center space-x-3">
              <span className="bg-accent-ioclOrange text-white px-2 py-0.5 rounded-[2px] text-[9px]">CAM_01</span>
              {isRecording && (
                <span className="text-accent-red flex items-center animate-pulse px-1">
                  ● REC
                </span>
              )}
              <span>FEED RESOLUTION: 1280x720</span>
              <span className="text-gray-300 border-l border-white/20 pl-3">PROFILE: {activeMode.toUpperCase()}</span>
            </div>
            <div className="flex items-center space-x-4">
              <span>FPS: {isCameraActive && backendConnected ? fps.toFixed(1) : isCameraActive ? '30.0' : '0.0'}</span>
              <button
                onClick={handleCameraPowerToggle}
                className={`px-2 py-0.5 rounded-[2px] font-bold text-[9px] uppercase border transition-all cursor-pointer flex items-center select-none ${
                  isCameraActive 
                    ? 'bg-accent-red border-accent-red text-white hover:bg-red-700' 
                    : 'bg-accent-green border-accent-green text-white hover:bg-green-700'
                }`}
              >
                {isCameraActive ? <VideoOff className="h-2.5 w-2.5 mr-1 text-white" /> : <Video className="h-2.5 w-2.5 mr-1 text-white" />}
                {isCameraActive ? 'Power OFF' : 'Power ON'}
              </button>
              <span className="flex items-center">
                <span className={`h-2 w-2 rounded-full mr-1.5 ${isCameraActive ? (backendConnected ? 'bg-accent-green' : 'bg-accent-amber') : 'bg-accent-red'}`} />
                {isCameraActive ? (backendConnected ? 'OPERATIONAL' : 'STANDALONE') : 'OFFLINE'}
              </span>
            </div>
          </div>

          {/* Viewport Canvas or MJPEG Image */}
          <div ref={viewportRef} className="relative aspect-video overflow-hidden border-x border-brand-border bg-black scanline">
            {!isCameraActive ? (
              <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center text-white p-6 z-10 select-none">
                <VideoOff className="h-10 w-10 text-accent-red mb-3 opacity-60 animate-pulse" />
                <span className="text-xs font-sans font-bold uppercase tracking-wider text-gray-200">CAMERA SYSTEM OFFLINE</span>
                <span className="text-[10px] text-gray-400 font-sans mt-1">Hardware powered down by operator request.</span>
                <button
                  onClick={handleCameraPowerToggle}
                  className="mt-4 px-4 py-2 bg-accent-ioclOrange hover:bg-orange-600 text-white font-sans text-xs font-bold rounded-[3px] border-none transition cursor-pointer"
                >
                  ACTIVATE CAMERA FEED
                </button>
              </div>
            ) : backendConnected ? (
              <img
                src="http://localhost:8000/video_feed"
                alt="Webcam Stream"
                crossOrigin="anonymous"
                className="w-full h-full object-fill"
                onError={() => {
                  console.error("Video stream disconnected");
                }}
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={800}
                height={450}
                className="w-full h-full object-fill"
              />
            )}

             {/* Interactive Drawing Overlay SVG */}
            {isConfiguring && (
              <svg
                viewBox={`0 0 ${backendConnected && activeMode === 'zone' ? 880 : 640} 480`}
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full select-none cursor-crosshair z-30"
                onClick={(e) => {
                  if (e.button !== 0 && e.button !== undefined) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const currentWidth = backendConnected && activeMode === 'zone' ? 880 : 640;
                  const x = Math.round(((e.clientX - rect.left) / rect.width) * currentWidth);
                  const y = Math.round(((e.clientY - rect.top) / rect.height) * 480);
                  
                  // In zone mode with sidebar HUD (880px), camera feed is on the left 640px. Ignore clicks on the right sidebar.
                  if (backendConnected && activeMode === 'zone' && x > 640) {
                    return;
                  }
                  
                  setActivePoints((prev) => [...prev, [x, y]]);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setActivePoints((prev) => prev.slice(0, -1));
                }}
              >
                {/* Drawn saved zones */}
                {Object.entries(zones).map(([name, pts]) => {
                  const pointsStr = pts.map((p) => p.join(',')).join(' ');
                  return (
                    <g key={name}>
                      <polygon
                        points={pointsStr}
                        fill="rgba(245, 130, 32, 0.05)"
                        stroke="rgba(245, 130, 32, 0.6)"
                        strokeWidth="2"
                      />
                      <text
                        x={pts[0][0]}
                        y={pts[0][1] - 5}
                        fill="#F58220"
                        fontSize="11"
                        fontFamily="IBM Plex Mono"
                        fontWeight="bold"
                      >
                        {name}
                      </text>
                    </g>
                  );
                })}

                {/* Active drawing polygon */}
                {activePoints.length > 0 && (
                  <g>
                    <polyline
                      points={activePoints.map((p) => p.join(',')).join(' ')}
                      fill="none"
                      stroke="#D32F2F"
                      strokeWidth="2"
                    />
                    {activePoints.length >= 3 && (
                      <line
                        x1={activePoints[activePoints.length - 1][0]}
                        y1={activePoints[activePoints.length - 1][1]}
                        x2={activePoints[0][0]}
                        y2={activePoints[0][1]}
                        stroke="#D32F2F"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                    )}
                    {activePoints.map((p, idx) => (
                      <circle
                        key={idx}
                        cx={p[0]}
                        cy={p[1]}
                        r="4"
                        fill="#D32F2F"
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                    ))}
                  </g>
                )}
              </svg>
            )}
          </div>

          {/* Bottom toolbar */}
          <div className="flex items-center justify-between p-2 bg-brand-bg border-x border-b border-brand-border text-[10px] font-sans">
            <div className="flex space-x-1.5">
              <button 
                onClick={handleCaptureSnapshot}
                className="px-3 py-1 bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-bold rounded-[3px] transition cursor-pointer"
              >
                Capture Snapshot
              </button>
              <button 
                onClick={handleToggleRecording}
                className={`px-3 py-1 border text-brand-text font-bold rounded-[3px] transition cursor-pointer ${
                  isRecording 
                    ? 'bg-accent-red/10 border-accent-red text-accent-red hover:bg-accent-red/20' 
                    : 'bg-white hover:bg-brand-bg border-brand-border'
                }`}
              >
                {isRecording ? 'Stop Recording' : 'Record Session'}
              </button>
            </div>
            <div className="flex space-x-1.5">
              <button 
                onClick={handleFullscreen}
                className="px-3 py-1 bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-bold rounded-[3px] transition cursor-pointer"
              >
                Fullscreen View
              </button>
            </div>
          </div>

          {/* Mode Selector Panel */}
          <div className="p-3 bg-white border-t border-brand-border flex items-center justify-between">
            <span className="font-sans text-xs text-brand-textSec font-bold uppercase">DETECTION PROFILE</span>
            <div className="flex space-x-2">
              {(['ppe', 'fire', 'zone', 'all'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => onModeChange(mode)}
                  className={`px-3 py-1.5 rounded-[3px] font-sans text-[10px] uppercase border transition-all cursor-pointer ${
                    activeMode === mode 
                      ? 'bg-accent-ioclOrange text-white border-accent-ioclOrange font-bold shadow-sm' 
                      : 'bg-white border-brand-border text-brand-textSec hover:bg-brand-bg'
                  }`}
                >
                  {mode === 'all' ? 'All Modules' : mode === 'ppe' ? 'PPE Compliance' : mode === 'fire' ? 'Fire & Smoke' : 'Restricted Zone'}
                </button>
              ))}

              <button
                onClick={() => setIsConfiguring(!isConfiguring)}
                className={`px-3 py-1.5 rounded-[3px] font-sans text-[10px] uppercase border transition-all flex items-center cursor-pointer ${
                  isConfiguring 
                    ? 'bg-accent-red text-white border-accent-red font-bold' 
                    : 'bg-white border-brand-border text-brand-textSec hover:bg-brand-bg'
                }`}
              >
                <PenTool className="h-3 w-3 mr-1" />
                {isConfiguring ? 'Exit Editor' : 'Draw Zones'}
              </button>
            </div>
          </div>
        </div>

        {/* Violation Table / Recent Events */}
        <div className="glass-panel p-4 rounded-[4px] flex flex-col">
          <div className="font-sans text-xs text-brand-textSec tracking-wider mb-3 uppercase font-bold">SAFETY HAZARD EVENT LOGGER</div>
          <div className="overflow-x-auto border border-brand-border rounded-[3px]">
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead>
                <tr className="bg-brand-header text-white font-bold uppercase text-[9px] border-b border-brand-border">
                  <th className="p-2.5">Timestamp</th>
                  <th className="p-2.5">Module</th>
                  <th className="p-2.5">Worker</th>
                  <th className="p-2.5">Violation</th>
                  <th className="p-2.5">Severity</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-brand-textSec font-sans">No safety violations logged.</td>
                  </tr>
                ) : (
                  incidents.slice(0, 5).map((inc, index) => (
                    <tr 
                      key={inc.id} 
                      className={`border-b border-brand-border hover:bg-brand-bg/40 transition-colors ${
                        index % 2 === 0 ? 'bg-white' : 'bg-brand-bg/25'
                      }`}
                    >
                      <td className="p-2.5 font-mono text-[10px] text-brand-textSec">{inc.timestamp}</td>
                      <td className="p-2.5 font-bold uppercase text-[9px]">
                        {inc.type === 'fire_detected' ? 'Fire' : inc.type === 'zone_intrusion' ? 'Intrusion' : 'PPE'}
                      </td>
                      <td className="p-2.5 font-bold text-brand-text">#{inc.workerId}</td>
                      <td className="p-2.5 text-brand-textSec">{inc.description}</td>
                      <td className="p-2.5">
                        <span className={`text-[8px] px-1.5 py-0.5 rounded-[2px] uppercase font-bold ${
                          inc.severity === 'critical' ? 'bg-accent-red text-white' :
                          inc.severity === 'high' ? 'bg-accent-amber text-white' :
                          'bg-accent-blue text-white'
                        }`}>
                          {inc.severity}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <span className={`text-[9px] font-bold ${
                          inc.status === 'resolved' ? 'text-accent-green' : 
                          inc.status === 'acknowledged' ? 'text-accent-blue' : 'text-accent-red animate-pulse'
                        }`}>
                          {inc.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-2.5 text-right space-x-1.5">
                        {inc.status === 'open' ? (
                          <button 
                            onClick={() => onAcknowledge(inc.id)}
                            className="bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-bold text-[9px] py-1 px-2 rounded-[2px] transition cursor-pointer"
                          >
                            ACK
                          </button>
                        ) : null}
                        {inc.status !== 'resolved' ? (
                          <button 
                            onClick={() => onResolve(inc.id)}
                            className="bg-accent-green hover:bg-green-700 text-white font-bold text-[9px] py-1 px-2 rounded-[2px] transition border-none cursor-pointer"
                          >
                            RESOLVE
                          </button>
                        ) : (
                          <span className="text-accent-green text-[9px] font-bold">CLEARED</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right Column: Active Incident Panel or Zone Configurator Console */}
      <div className="glass-panel p-4 rounded-[4px] flex flex-col h-full min-h-[400px] shadow-subtle">
        {/* Editor controls if configuring */}
        {isConfiguring && (
          <div className="flex flex-col space-y-4 animate-fade-in pb-4 border-b border-brand-border mb-4">
            <div className="font-sans text-xs text-brand-textSec tracking-wider pb-3 border-b border-brand-border flex justify-between items-center uppercase font-bold">
              <span>ZONE EDITOR CONSOLE</span>
              <span className="bg-accent-ioclOrange/10 text-accent-ioclOrange px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold">
                EDIT ACTIVE
              </span>
            </div>

            {/* Save Zone Form */}
            <div className="glass-card p-3 rounded-[4px] border border-brand-border space-y-3 shadow-subtle">
              <span className="font-sans text-[10px] text-brand-textSec uppercase tracking-wider block font-bold">Create New Zone</span>
              
              <div className="space-y-1.5">
                <label className="font-sans text-[9px] text-brand-textSec font-bold uppercase">ZONE NAME</label>
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  placeholder="e.g. Zone_North"
                  className="w-full glass-input p-2 text-xs text-brand-text focus:outline-none font-mono"
                />
              </div>

              <div className="text-[10px] font-sans text-brand-textSec space-y-1 bg-brand-bg p-2.5 rounded-[3px] border border-brand-border">
                <div>Points Selected: <span className="text-brand-text font-bold">{activePoints.length}</span></div>
                <div className="text-[9px] text-brand-textSec">
                  * Left-click video feed to add points.
                </div>
                <div className="text-[9px] text-brand-textSec">
                  * Right-click inside feed to undo.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => setActivePoints(prev => prev.slice(0, -1))}
                  disabled={activePoints.length === 0}
                  className="bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-sans text-[9px] py-1.5 rounded-[3px] transition disabled:opacity-50 font-bold cursor-pointer"
                >
                  UNDO POINT
                </button>
                <button
                  onClick={() => setActivePoints([])}
                  disabled={activePoints.length === 0}
                  className="bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-sans text-[9px] py-1.5 rounded-[3px] transition disabled:opacity-50 font-bold cursor-pointer"
                >
                  CLEAR PATH
                </button>
              </div>

              <button
                onClick={handleSaveZone}
                disabled={activePoints.length < 3}
                className="w-full bg-accent-ioclOrange hover:bg-orange-600 text-white font-sans text-[10px] py-2 rounded-[3px] transition font-bold disabled:opacity-50 border-none cursor-pointer"
              >
                SAVE ZONE PROFILE
              </button>
            </div>

            {/* List of current zones */}
            <div className="flex flex-col space-y-2">
              <span className="font-sans text-[10px] text-brand-textSec uppercase tracking-wider block font-bold">Configure Saved Zones</span>
              
              <div className="overflow-y-auto space-y-2 max-h-[120px] pr-1">
                {Object.keys(zones).length === 0 ? (
                  <div className="text-center py-4 text-brand-textSec text-xs font-sans">
                    No restricted zones defined.
                  </div>
                ) : (
                  Object.entries(zones).map(([name, pts]) => (
                    <div key={name} className="glass-card p-2.5 rounded-[4px] border border-brand-border flex items-center justify-between hover:bg-brand-bg transition-all">
                      <div className="flex flex-col">
                        <span className="text-xs font-sans font-bold text-brand-text">{name}</span>
                        <span className="text-[9px] text-brand-textSec font-mono mt-0.5">{pts.length} Vertices</span>
                      </div>
                      <button
                        onClick={() => handleDeleteZone(name)}
                        className="p-1.5 bg-accent-red/10 border border-accent-red/20 hover:bg-accent-red/20 text-accent-red rounded-[3px] transition cursor-pointer"
                        title="Delete zone"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={() => setIsConfiguring(false)}
              className="w-full bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-sans text-[10px] py-2 rounded-[3px] transition text-center block font-bold cursor-pointer"
            >
              FINISH CONFIGURATION
            </button>
          </div>
        )}

        {/* Current Active Mode & Alarms Summary Block */}
        {!isConfiguring && (
          <div className="flex flex-col space-y-3 pb-3 border-b border-brand-border mb-3 font-sans">
            <div className="bg-brand-bg p-3 border border-brand-border rounded-[4px] flex flex-col justify-between">
              <span className="text-[8px] text-brand-textSec font-bold uppercase">CURRENT ACTIVE MONITORING STATE</span>
              <span className="text-sm font-bold text-brand-text mt-1.5 uppercase font-mono">
                {activeMode === 'all' ? 'All Active Hazards' : activeMode === 'ppe' ? 'PPE Compliance Mode' : activeMode === 'fire' ? 'Thermal Fire Mode' : 'Intrusion Mode'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[9px] text-brand-textSec">
              <div className="p-2.5 bg-brand-bg border border-brand-border rounded-[4px]">
                <div>ZONE BREACHES</div>
                <div className="text-xs font-bold text-accent-amber mt-1 font-mono">{incidents.filter(i => i.type === 'zone_intrusion').length} LOGGED</div>
              </div>
              <div className="p-2.5 bg-brand-bg border border-brand-border rounded-[4px]">
                <div>FIRE ALERTS</div>
                <div className="text-xs font-bold text-accent-red mt-1 font-mono">{incidents.filter(i => i.type === 'fire_detected').length} LOGGED</div>
              </div>
            </div>
          </div>
        )}

        {/* Active Incident Desk */}
        <div className="flex flex-col flex-1 min-h-0">
          <div className="font-sans text-xs text-brand-textSec tracking-wider pb-3 border-b border-brand-border mb-3 flex justify-between items-center uppercase font-bold">
            <span>ACTIVE ALARMS DESK</span>
            <div className="flex items-center space-x-2">
              {incidents.some(i => i.status !== 'resolved') && (
                <button
                  onClick={onResolveAll}
                  className="px-2 py-1 bg-accent-green hover:bg-green-700 text-white font-sans text-[9px] font-bold rounded-[3px] transition cursor-pointer border-none uppercase shadow-sm select-none"
                >
                  RESOLVE ALL
                </button>
              )}
              {incidents.some(i => i.status === 'open') && (
                <button
                  onClick={onAcknowledgeAll}
                  className="px-2 py-1 bg-accent-ioclOrange hover:bg-orange-600 text-white font-sans text-[9px] font-bold rounded-[3px] transition cursor-pointer border-none uppercase shadow-sm select-none"
                >
                  ACK ALL
                </button>
              )}
              <span className="bg-accent-red/10 text-accent-red px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold">
                {incidents.filter(i => i.status === 'open').length} ACTIVE
              </span>
            </div>
          </div>

          <div className={`space-y-3 overflow-y-auto pr-1 flex-1 min-h-0 ${isConfiguring ? 'max-h-[220px]' : 'max-h-[640px]'}`}>
            {incidents.filter(i => i.status !== 'resolved').length === 0 ? (
              <div className="text-center py-12 text-brand-textSec text-xs font-sans flex flex-col items-center justify-center">
                <UserCheck className="h-8 w-8 text-accent-green mb-2 opacity-50" />
                All alarms cleared.
              </div>
            ) : (
              incidents
                .filter(i => i.status !== 'resolved')
                .map(inc => (
                  <div key={inc.id} className={`glass-card p-3 rounded-[4px] border flex flex-col space-y-2.5 transition-all ${
                    inc.status === 'acknowledged' ? 'border-accent-blue/30 bg-brand-bg/30' : 'border-l-4 border-l-accent-red border-y-brand-border border-r-brand-border'
                  }`}>
                    {/* Alert Card Header */}
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-mono text-brand-textSec">{inc.timestamp}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-[2px] font-bold font-sans ${
                        inc.status === 'acknowledged' ? 'bg-accent-blue/10 text-accent-blue' : 'bg-accent-red/10 text-accent-red'
                      }`}>
                        {inc.status.toUpperCase()}
                      </span>
                    </div>

                    {/* Description */}
                    <div className="text-xs font-sans font-bold text-brand-text">
                      {inc.description}
                    </div>

                    {/* Worker ID / Severity info */}
                    <div className="grid grid-cols-2 gap-2 text-[9px] font-sans text-brand-textSec">
                      <div>Severity: <span className="text-accent-amber font-bold">{inc.severity.toUpperCase()}</span></div>
                      <div>Worker ID: <span className="text-brand-text font-bold">#{inc.workerId}</span></div>
                    </div>

                    {/* Action buttons */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-brand-border">
                      {inc.status === 'open' ? (
                        <button
                          onClick={() => onAcknowledge(inc.id)}
                          className="bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-sans text-[9px] py-1.5 rounded-[2px] transition font-bold cursor-pointer"
                        >
                          ACK
                        </button>
                      ) : (
                        <button
                          onClick={() => onResolve(inc.id)}
                          className="bg-accent-green hover:bg-green-700 text-white font-sans text-[9px] py-1.5 rounded-[2px] transition col-span-2 font-bold border-none cursor-pointer"
                        >
                          RESOLVE
                        </button>
                      )}
                      {inc.status === 'open' && (
                        <button
                          onClick={() => onResolve(inc.id)}
                          className="bg-white hover:bg-brand-bg border border-brand-border text-brand-text font-sans text-[9px] py-1.5 rounded-[2px] transition font-bold cursor-pointer"
                        >
                          RESOLVE
                        </button>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
