import React, { useState } from 'react';
import { FileText, Download } from 'lucide-react';
import type { Incident } from '../types';

interface ReportsPageProps {
  incidents: Incident[];
  complianceRate: number;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ incidents, complianceRate }) => {
  const [dateRange, setDateRange] = useState({ start: '2026-06-01', end: '2026-06-30' });
  const [reportType, setReportType] = useState<'all' | 'ppe' | 'fire' | 'zone'>('all');
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleDownload = (format: 'pdf' | 'csv') => {
    setDownloading(format);
    // Simulate API download call
    setTimeout(() => {
      setDownloading(null);
      // Trigger browser file download (mocked backend redirect/stream)
      const url = `http://localhost:8000/reports/export?format=${format}&type=${reportType}&start=${dateRange.start}&end=${dateRange.end}`;
      window.open(url, '_blank');
    }, 1500);
  };

  // Previews derived from actual incidents list
  const totalViolations = incidents.filter(i => i.type === 'ppe_violation').length;
  const totalFire = incidents.filter(i => i.type === 'fire_detected' || i.type === 'smoke_detected').length;
  const totalZone = incidents.filter(i => i.type === 'zone_intrusion').length;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in text-brand-text font-sans">
      <div className="glass-panel p-6 rounded-[4px] flex flex-col space-y-6 shadow-subtle bg-white">
        <div className="pb-3 border-b border-brand-border flex items-center space-x-2">
          <FileText className="h-4 w-4 text-accent-ioclOrange" />
          <span className="text-xs font-bold tracking-wider text-brand-text uppercase">SAFETY AUDIT REPORT BUILDER</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Report Type Selector */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-brand-textSec uppercase">REPORT MODULE TARGET</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full glass-input p-2 text-xs text-brand-text focus:outline-none font-sans cursor-pointer bg-white"
            >
              <option value="all">ALL SAFETY MODULES SUMMARY</option>
              <option value="ppe">PPE COMPLIANCE VIOLATIONS ONLY</option>
              <option value="fire">FIRE & SMOKE ALERTS ONLY</option>
              <option value="zone">RESTRICTED ZONE INTRUSIONS ONLY</option>
            </select>
          </div>

          {/* Date range selection */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-brand-textSec uppercase">DATE INTERVAL RANGE</label>
            <div className="grid grid-cols-2 gap-4">
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="w-full glass-input p-2 text-xs text-brand-text focus:outline-none font-sans bg-white cursor-pointer"
              />
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="w-full glass-input p-2 text-xs text-brand-text focus:outline-none font-sans bg-white cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* System Summary Preview */}
        <div className="rounded-[4px] border border-brand-border bg-brand-bg p-4 space-y-4 shadow-subtle">
          <div className="text-[10px] text-accent-ioclOrange font-bold tracking-wider uppercase">GENERATE PREVIEW ESTIMATES</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center font-sans">
            <div className="p-3 bg-white rounded-[3px] border border-brand-border">
              <div className="text-brand-textSec text-[10px] font-bold">TOTAL VIOLATIONS</div>
              <div className="text-lg font-bold text-brand-text mt-1">{totalViolations}</div>
            </div>
            <div className="p-3 bg-white rounded-[3px] border border-brand-border">
              <div className="text-brand-textSec text-[10px] font-bold">FIRE SIGNALS</div>
              <div className="text-lg font-bold text-brand-text mt-1">{totalFire}</div>
            </div>
            <div className="p-3 bg-white rounded-[3px] border border-brand-border">
              <div className="text-brand-textSec text-[10px] font-bold">ZONE BREACHES</div>
              <div className="text-lg font-bold text-brand-text mt-1">{totalZone}</div>
            </div>
            <div className="p-3 bg-white rounded-[3px] border border-brand-border">
              <div className="text-brand-textSec text-[10px] font-bold">AVG. COMPLIANCE</div>
              <div className="text-lg font-bold text-accent-green mt-1">{complianceRate}%</div>
            </div>
          </div>
        </div>

        {/* Download Trigger Buttons */}
        <div className="flex items-center space-x-4 pt-4 border-t border-brand-border">
          <button
            onClick={() => handleDownload('pdf')}
            disabled={downloading !== null}
            className="flex-1 bg-accent-blue hover:bg-blue-800 text-white py-3 rounded-[3px] font-sans text-xs flex items-center justify-center space-x-2 transition font-bold border-none cursor-pointer disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{downloading === 'pdf' ? 'GENERATING PDF SYSTEM...' : 'EXPORT SAFETY AUDIT PDF'}</span>
          </button>
          
          <button
            onClick={() => handleDownload('csv')}
            disabled={downloading !== null}
            className="flex-1 bg-accent-ioclOrange hover:bg-orange-600 text-white py-3 rounded-[3px] font-sans text-xs flex items-center justify-center space-x-2 transition font-bold border-none cursor-pointer disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{downloading === 'csv' ? 'GENERATING CSV SHEETS...' : 'EXPORT RAW DATA CSV'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
