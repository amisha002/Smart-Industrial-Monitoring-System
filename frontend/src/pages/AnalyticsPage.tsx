import React from 'react';
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { Incident } from '../types';

interface AnalyticsPageProps {
  incidents: Incident[];
}



// Predefined daily baseline starts at 100% clean across operating hours
const baseDailyTrend = [
  { hour: '08:00', compliance: 100, score: 100 },
  { hour: '10:00', compliance: 100, score: 100 },
  { hour: '12:00', compliance: 100, score: 100 },
  { hour: '14:00', compliance: 100, score: 100 },
  { hour: '16:00', compliance: 100, score: 100 },
  { hour: '18:00', compliance: 100, score: 100 },
  { hour: '20:00', compliance: 100, score: 100 },
];

const baseHourlyZoneBreaches = [
  { hour: '08:00', breaches: 0 },
  { hour: '10:00', breaches: 0 },
  { hour: '12:00', breaches: 0 },
  { hour: '14:00', breaches: 0 },
  { hour: '16:00', breaches: 0 },
  { hour: '18:00', breaches: 0 },
  { hour: '20:00', breaches: 0 },
];

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ incidents }) => {
  // Parse dynamic live metrics from incidents list (no hardcoded baselines)
  const helmetCount = incidents.filter(i => i.type === 'ppe_violation' && i.description.toLowerCase().includes('helmet')).length;
  const suitCount = incidents.filter(i => i.type === 'ppe_violation' && i.description.toLowerCase().includes('suit')).length;
  const bootsCount = incidents.filter(i => i.type === 'ppe_violation' && (i.description.toLowerCase().includes('boot') || i.description.toLowerCase().includes('shoe'))).length;
  const zoneCount = incidents.filter(i => i.type === 'zone_intrusion').length;
  const fireCount = incidents.filter(i => i.type === 'fire_detected' || i.type === 'smoke_detected').length;

  const ppeViolationsHeatmap = [
    { category: 'Helmet Missing', count: helmetCount },
    { category: 'IFR Suit Missing', count: suitCount },
    { category: 'Boots Missing', count: bootsCount },
    { category: 'Zone Breach', count: zoneCount },
    { category: 'Fire Signal', count: fireCount },
  ];

  // Dynamic hourly zone breaches based on live incident timestamps
  const hourlyZoneBreaches = baseHourlyZoneBreaches.map(item => {
    const targetHour = parseInt(item.hour.split(':')[0]);
    const matchedCount = incidents.filter(inc => {
      if (inc.type !== 'zone_intrusion') return false;
      const incHour = parseInt(inc.timestamp.split(':')[0]);
      return Math.abs(incHour - targetHour) <= 1;
    }).length;
    return {
      ...item,
      breaches: matchedCount
    };
  });

  // Dynamic daily compliance trends based on active incidents logged up to each hour today
  const todayComplianceTrend = baseDailyTrend.map((item) => {
    const targetHour = parseInt(item.hour.split(':')[0]);
    
    // Filter incidents logged before or at this hour
    const historicalIncidents = incidents.filter(inc => {
      const incHour = parseInt(inc.timestamp.split(':')[0]);
      return incHour <= targetHour;
    });

    const vCount = historicalIncidents.filter(i => i.type === 'ppe_violation').length;
    const zBreach = historicalIncidents.filter(i => i.type === 'zone_intrusion').length;
    const fEvent = historicalIncidents.filter(i => i.type === 'fire_detected' || i.type === 'smoke_detected').length;

    const penalty = vCount * 5 + zBreach * 10 + fEvent * 20;
    const score = Math.max(0, 100 - penalty);
    const compliance = vCount > 0 ? Math.max(70, 100 - vCount * 15) : 100;

    return {
      hour: item.hour,
      compliance: compliance,
      score: score
    };
  });

  return (
    <div className="space-y-6 animate-fade-in text-brand-text">
      {/* Top row: Compliance & safety trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compliance trend */}
        <div className="glass-panel p-4 rounded-[4px] flex flex-col">
          <div className="font-sans text-xs text-brand-textSec font-bold uppercase tracking-wider mb-4">DAILY COMPLIANCE TRENDS (TODAY)</div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={todayComplianceTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCompliance" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#005691" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#005691" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="hour" stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} />
                <YAxis stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} domain={[70, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D6D6D6', color: '#222222', fontSize: 11, fontFamily: 'IBM Plex Sans' }}
                  labelStyle={{ color: '#F58220' }}
                />
                <Area type="monotone" dataKey="compliance" stroke="#005691" strokeWidth={2} fillOpacity={1} fill="url(#colorCompliance)" name="PPE Compliance %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Safety score trend */}
        <div className="glass-panel p-4 rounded-[4px] flex flex-col">
          <div className="font-sans text-xs text-brand-textSec font-bold uppercase tracking-wider mb-4">DAILY SAFETY SCORE TREND (TODAY)</div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={todayComplianceTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="hour" stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} />
                <YAxis stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} domain={[70, 100]} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D6D6D6', color: '#222222', fontSize: 11, fontFamily: 'IBM Plex Sans' }}
                  labelStyle={{ color: '#F58220' }}
                />
                <Line type="monotone" dataKey="score" stroke="#F58220" strokeWidth={2.5} dot={{ fill: '#F58220', strokeWidth: 1 }} name="Safety Score" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row: restricted zone breaches & incident heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hourly Zone breaches */}
        <div className="glass-panel p-4 rounded-[4px] flex flex-col lg:col-span-2">
          <div className="font-sans text-xs text-brand-textSec font-bold uppercase tracking-wider mb-4">RESTRICTED ZONE BREACH PATTERNS (HOURLY)</div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyZoneBreaches} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="hour" stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} />
                <YAxis stroke="#555555" style={{ fontSize: 10, fontFamily: 'IBM Plex Sans' }} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#D6D6D6', color: '#222222', fontSize: 11, fontFamily: 'IBM Plex Sans' }}
                  labelStyle={{ color: '#F58220' }}
                />
                <Bar dataKey="breaches" fill="#D32F2F" radius={[2, 2, 0, 0]} name="Breaches" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Heatmap/Breakdown */}
        <div className="glass-panel p-4 rounded-[4px] flex flex-col">
          <div className="font-sans text-xs text-brand-textSec font-bold uppercase tracking-wider mb-4">INCIDENT CATEGORY HEATMAP</div>
          
          <div className="flex-1 flex flex-col justify-center space-y-4">
            {ppeViolationsHeatmap.map((item, idx) => {
              const maxCount = Math.max(...ppeViolationsHeatmap.map(h => h.count));
              const percent = (item.count / maxCount) * 100;
              
              return (
                <div key={item.category} className="space-y-1.5 font-sans">
                  <div className="flex justify-between text-xs">
                    <span className="text-brand-textSec font-semibold">{item.category}</span>
                    <span className="text-brand-text font-bold">{item.count} events</span>
                  </div>
                  <div className="h-2 rounded-[2px] bg-brand-bg overflow-hidden border border-brand-border">
                    <div 
                      className={`h-full rounded-[2px] transition-all duration-1000 ${
                        idx === 0 ? 'bg-accent-amber' : 
                        idx === 1 ? 'bg-accent-red' : 
                        idx === 2 ? 'bg-accent-cyan' : 'bg-accent-blue'
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
