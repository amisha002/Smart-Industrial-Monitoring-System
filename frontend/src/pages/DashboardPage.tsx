import React from 'react';
import type { SafetyStats, Incident } from '../types';
import { Shield, AlertTriangle, Flame, ShieldAlert, Users, TrendingUp } from 'lucide-react';

interface DashboardPageProps {
  stats: SafetyStats;
  incidents: Incident[];
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ stats, incidents, onNavigate }) => {
  // Determine Safety Status Level
  let scoreColor = 'stroke-accent-green';
  let scoreText = 'SAFE';
  let scoreTextColor = 'text-accent-green';
  let scoreBg = 'bg-accent-green/10';

  if (stats.safetyScore < 50) {
    scoreColor = 'stroke-accent-red';
    scoreText = 'CRITICAL';
    scoreTextColor = 'text-accent-red';
    scoreBg = 'bg-accent-red/10';
  } else if (stats.safetyScore < 80) {
    scoreColor = 'stroke-accent-amber';
    scoreText = 'CAUTION';
    scoreTextColor = 'text-accent-amber';
    scoreBg = 'bg-accent-amber/10';
  }

  // Calculate SVG circular stroke offset
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (stats.safetyScore / 100) * circumference;

  const openIncidents = incidents.filter(i => i.status === 'open');

  return (
    <div className="space-y-6 animate-fade-in text-brand-text">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Workers */}
        <div className="glass-card p-4 rounded-[4px] relative overflow-hidden border border-brand-border shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-brand-textSec text-xs font-sans tracking-wider uppercase font-bold">ACTIVE WORKERS</span>
            <Users className="h-4 w-4 text-accent-ioclOrange" />
          </div>
          <div className="mt-4 flex items-baseline">
            <span className="text-3xl font-sans font-bold tracking-tight text-brand-text">{stats.workersDetected}</span>
            <span className="ml-2 text-xs text-brand-textSec font-mono">ON FEED</span>
          </div>
        </div>

        {/* Compliance */}
        <div className="glass-card p-4 rounded-[4px] relative overflow-hidden border border-brand-border shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-brand-textSec text-xs font-sans tracking-wider uppercase font-bold">PPE COMPLIANCE</span>
            <Shield className="h-4 w-4 text-accent-green" />
          </div>
          <div className="mt-4 flex items-baseline">
            <span className="text-3xl font-sans font-bold tracking-tight text-brand-text">{stats.complianceRate}%</span>
            <span className="ml-2 text-xs text-accent-green font-mono flex items-center font-bold">
              <TrendingUp className="h-3 w-3 mr-0.5" /> NOMINAL
            </span>
          </div>
        </div>

        {/* PPE Violations */}
        <div className="glass-card p-4 rounded-[4px] relative overflow-hidden border border-brand-border shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-brand-textSec text-xs font-sans tracking-wider uppercase font-bold">ACTIVE VIOLATIONS</span>
            <ShieldAlert className="h-4 w-4 text-accent-amber" />
          </div>
          <div className="mt-4 flex items-baseline">
            <span className="text-3xl font-sans font-bold tracking-tight text-accent-amber">{stats.violationsCount}</span>
            <span className="ml-2 text-xs text-brand-textSec font-mono">UNRESOLVED</span>
          </div>
        </div>

        {/* Zone Intrusion */}
        <div className="glass-card p-4 rounded-[4px] relative overflow-hidden border border-brand-border shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-brand-textSec text-xs font-sans tracking-wider uppercase font-bold">ZONE BREACHES</span>
            <AlertTriangle className="h-4 w-4 text-accent-red" />
          </div>
          <div className="mt-4 flex items-baseline">
            <span className="text-3xl font-sans font-bold tracking-tight text-accent-red">{stats.zoneBreaches}</span>
            <span className="ml-2 text-xs text-brand-textSec font-mono">TODAY</span>
          </div>
        </div>

        {/* Fire Events */}
        <div className="glass-card p-4 rounded-[4px] relative overflow-hidden border border-brand-border shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-brand-textSec text-xs font-sans tracking-wider uppercase font-bold">FIRE / SMOKE</span>
            <Flame className="h-4 w-4 text-accent-red animate-pulse" />
          </div>
          <div className="mt-4 flex items-baseline">
            <span className={`text-3xl font-sans font-bold tracking-tight ${stats.fireEvents > 0 ? 'text-accent-red' : 'text-brand-textSec'}`}>
              {stats.fireEvents}
            </span>
            <span className="ml-2 text-xs text-brand-textSec font-mono">ALERTS</span>
          </div>
        </div>
      </div>

      {/* Main Panel grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Safety Score Circular Gauge */}
        <div className="glass-card p-6 rounded-[4px] border border-brand-border flex flex-col items-center justify-center relative shadow-subtle">
          <div className="absolute top-3 left-4 font-sans text-xs text-brand-textSec tracking-wider uppercase font-bold">SYSTEM SAFETY SCORE</div>
          
          <div className="relative flex items-center justify-center my-6">
            {/* SVG Arc Gauge */}
            <svg className="w-48 h-48 transform -rotate-90">
              {/* Outer track */}
              <circle
                cx="96"
                cy="96"
                r={radius}
                className="stroke-brand-bg"
                strokeWidth="12"
                fill="transparent"
              />
              {/* Colored active arc */}
              <circle
                cx="96"
                cy="96"
                r={radius}
                className={`${scoreColor} transition-all duration-1000 ease-out`}
                strokeWidth="12"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
              />
            </svg>

            {/* Middle text display */}
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-5xl font-sans font-bold tracking-tighter text-brand-text">{stats.safetyScore}</span>
              <span className="text-[10px] text-brand-textSec font-mono tracking-widest mt-1">PERCENT</span>
            </div>
          </div>

          <div className={`mt-2 px-6 py-1.5 rounded-[3px] font-mono text-sm font-semibold tracking-widest border border-brand-border ${scoreTextColor} ${scoreBg}`}>
            {scoreText}
          </div>
          
          <div className="mt-4 text-center text-xs text-brand-textSec max-w-[240px]">
            Real-time compliance weighting algorithm based on active sensor breaches, fire signals, and PPE metrics.
          </div>
        </div>

        {/* Live System Diagnostics / digital twin panel */}
        <div className="glass-card p-6 rounded-[4px] border border-brand-border lg:col-span-2 relative flex flex-col shadow-subtle">
          <div className="font-sans text-xs text-brand-textSec tracking-wider mb-4 uppercase font-bold">ACTIVE COMMAND SUMMARY</div>
          
          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border flex flex-col justify-between">
                <span className="text-brand-textSec text-xs font-sans font-bold">CRITICAL INCIDENTS</span>
                <span className="text-2xl font-mono font-bold text-accent-red mt-2">
                  {incidents.filter(i => i.severity === 'critical' && i.status === 'open').length}
                </span>
                <button onClick={() => onNavigate('incidents')} className="text-left text-[10px] text-accent-ioclOrange font-sans font-bold mt-3 hover:underline cursor-pointer">
                  VIEW CRITICAL ALERTS →
                </button>
              </div>

              <div className="p-4 rounded-[4px] bg-brand-bg border border-brand-border flex flex-col justify-between">
                <span className="text-brand-textSec text-xs font-sans font-bold">ACTIVE DETECTORS</span>
                <span className="text-2xl font-mono font-bold text-brand-text mt-2">3 / 3</span>
                <span className="text-[10px] text-accent-green font-sans mt-3 flex items-center font-bold">
                  <span className="h-1.5 w-1.5 bg-accent-green rounded-full mr-1.5 animate-pulse" />
                  SYSTEM NOMINAL
                </span>
              </div>
            </div>

            <div className="rounded-[4px] border border-brand-border bg-brand-bg p-4">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs text-brand-textSec font-sans font-bold">ACTIVE UNACKNOWLEDGED INCIDENTS</span>
                <span className="text-[10px] bg-accent-red/10 border border-accent-red/20 text-accent-red px-2 py-0.5 rounded font-mono font-bold">
                  {openIncidents.length} OPEN
                </span>
              </div>

              {openIncidents.length === 0 ? (
                <div className="text-center py-6 text-brand-textSec text-xs font-sans">
                  No active incidents detected.
                </div>
              ) : (
                <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                  {openIncidents.slice(0, 3).map(inc => (
                    <div key={inc.id} className="flex justify-between items-center text-xs p-2.5 rounded-[4px] bg-white border border-brand-border">
                      <div className="flex items-center space-x-2">
                        <span className={`h-2 w-2 rounded-full ${
                          inc.severity === 'critical' ? 'bg-accent-red' : 
                          inc.severity === 'high' ? 'bg-accent-amber' : 'bg-accent-blue'
                        }`} />
                        <span className="font-sans font-medium text-brand-text">{inc.description}</span>
                      </div>
                      <span className="text-brand-textSec font-mono text-[10px]">{inc.timestamp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
