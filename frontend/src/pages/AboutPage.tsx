import React from 'react';
import { ShieldAlert, BookOpen, Layers, Terminal, Flame, AlertTriangle, Monitor, FileSpreadsheet } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in text-brand-text font-sans pb-8">
      <div className="glass-panel p-6 rounded-[4px] bg-white border border-brand-border space-y-6 shadow-subtle">
        <div className="pb-3 border-b border-brand-border flex items-center space-x-2">
          <BookOpen className="h-4 w-4 text-accent-ioclOrange" />
          <span className="text-xs font-bold tracking-wider text-brand-text uppercase">SAFETY OPERATIONS MANUAL</span>
        </div>

        {/* IOCL MISSION STATEMENT */}
        <div className="p-4 rounded-[4px] bg-brand-bg/50 border border-brand-border border-l-4 border-l-accent-ioclOrange space-y-2 text-xs">
          <div className="font-bold text-brand-text uppercase tracking-wider">IOCL ZERO ACCIDENT VISION (ZAV)</div>
          <p className="text-brand-textSec leading-relaxed">
            This AI-powered industrial safety monitoring command center is engineered for high-risk petrochemical environments. By leveraging state-of-the-art computer vision models at edge-computing gateways, the system provides autonomous, continuous compliance tracking to support Indian Oil Corporation Limited's commitment to absolute operational safety.
          </p>
        </div>

        {/* DETECTORS AND ENGINES GRID */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border mb-2">
                <ShieldAlert className="h-4 w-4" />
                <span>YOLO11 PPE MODEL</span>
              </div>
              <p className="text-brand-textSec leading-relaxed">
                Identifies personal protective equipment (PPE) elements. Tracks association vectors between workers and safety wear.
              </p>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-brand-textSec mt-3 font-medium">
              <li>Class 1: Hard Hat (Safety Helmet)</li>
              <li>Class 5: Safety Vest (IFR Suit)</li>
              <li>Class 6: IFR Flame-retardant Suit</li>
              <li>Class 4: Safety Boots (Boots)</li>
            </ul>
          </div>

          <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border mb-2">
                <Flame className="h-4 w-4" />
                <span>FIRE & SMOKE DETECTOR</span>
              </div>
              <p className="text-brand-textSec leading-relaxed">
                Dual-channel YOLOv8 convolutional classifier optimized for early-stage thermal anomaly detection in open refinery yards.
              </p>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-brand-textSec mt-3 font-medium">
              <li>Channel A: Flame detection pixels</li>
              <li>Channel B: Smoke plume expansion</li>
              <li>Dual classification validation</li>
              <li>Refinery Boiler House optimize</li>
            </ul>
          </div>

          <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border mb-2">
                <AlertTriangle className="h-4 w-4" />
                <span>RESTRICTED ZONE ENGINE</span>
              </div>
              <p className="text-brand-textSec leading-relaxed">
                Real-time geometric containment checker using a 2D ray-casting polygon intersection algorithm.
              </p>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-brand-textSec mt-3 font-medium">
              <li>Arbitrary coordinate mapping</li>
              <li>Ray-casting containment logic</li>
              <li>Intruder detection cooldowns</li>
              <li>Multi-zone overlap checks</li>
            </ul>
          </div>
        </div>

        {/* CORE PLATFORM FEATURES */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-3">
            <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border">
              <Monitor className="h-4 w-4" />
              <span>LIVE RECORDING & FEED UTILITIES</span>
            </div>
            <p className="text-brand-textSec leading-relaxed">
              Provides real-time HTML5 client-side video session recording (compiled to high-fidelity WebM format at 30 FPS). Built-in snapshot capture tool downloads clean frames instantly. Includes fullscreen viewport scaling with customized drawing adjustments to prevent canvas aspect-ratio stretching.
            </p>
          </div>

          <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-3">
            <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border">
              <FileSpreadsheet className="h-4 w-4" />
              <span>ANALYTICS & AUDIT COMPLIANCE</span>
            </div>
            <p className="text-brand-textSec leading-relaxed">
              Dynamically maps daily (hourly) safety compliance rates, incident heatmaps, and zone breach patterns from active telemetry. Generates print-ready HTML/CSS Safety Audit Report PDF formats containing performance summaries and log history logs directly from your browser.
            </p>
          </div>
        </div>

        {/* RULE ENGINE SPECIFICATION */}
        <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border text-xs space-y-3">
          <div className="flex items-center space-x-2 text-accent-ioclOrange font-bold pb-2 border-b border-brand-border">
            <Layers className="h-4 w-4" />
            <span>COMPLIANCE RULE WEIGHTING ENGINE</span>
          </div>
          <p className="text-brand-textSec leading-relaxed">
            The safety telemetry engine uses dynamic compliance scaling calculations linked directly to active workspace hazards:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center mt-2 font-mono">
            <div className="p-3 bg-white border border-brand-border rounded">
              <div className="text-[10px] text-brand-textSec">BASELINE</div>
              <div className="text-base font-bold text-accent-green mt-1">100%</div>
            </div>
            <div className="p-3 bg-white border border-brand-border rounded">
              <div className="text-[10px] text-brand-textSec">PPE VIOLATION</div>
              <div className="text-base font-bold text-accent-amber mt-1">-5%</div>
            </div>
            <div className="p-3 bg-white border border-brand-border rounded">
              <div className="text-[10px] text-brand-textSec">ZONE BREACH</div>
              <div className="text-base font-bold text-accent-red mt-1">-10%</div>
            </div>
            <div className="p-3 bg-white border border-brand-border rounded">
              <div className="text-[10px] text-brand-textSec">FIRE SIGNAL</div>
              <div className="text-base font-bold text-accent-red mt-1">-20%</div>
            </div>
          </div>
        </div>

        {/* HEALTH TERMINAL */}
        <div className="p-5 rounded-[4px] bg-brand-bg border border-brand-border space-y-3">
          <div className="flex items-center space-x-2 text-accent-ioclOrange text-xs font-bold pb-2 border-b border-brand-border">
            <Terminal className="h-4 w-4" />
            <span>SYSTEM HEALTH TERMINAL</span>
          </div>
          <div className="font-mono text-[11px] text-accent-green space-y-1.5 p-3 rounded-[3px] bg-[#1E293B] border border-brand-border shadow-inner">
            <div>[OK] Deployed Safety Core Model: YOLO11s (Inference latency ~14ms)</div>
            <div>[OK] Deployed Fire & Smoke Classifier: YOLOv8s (Anomalies nominal)</div>
            <div>[OK] Deployed WebSocket Server: ws://localhost:8000/ws</div>
            <div>[OK] Ray-casting Restricted Zone containment engine active.</div>
            <div>[OK] GPU status: CUDA core utilization nominal (14%).</div>
            <div className="text-gray-400 mt-2">Platform Version: v1.1.0-IOCL-SOC. Theme: Command Operations SOC (Light).</div>
          </div>
        </div>
      </div>
    </div>
  );
};
