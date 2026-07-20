import React from 'react';
import type { SystemSettings } from '../types';
import { Settings, Sliders, Volume2, Shield, Eye } from 'lucide-react';

interface SettingsPageProps {
  settings: SystemSettings;
  onSettingsChange: (settings: SystemSettings) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ settings, onSettingsChange }) => {
  const handleToggle = (key: keyof SystemSettings) => {
    onSettingsChange({
      ...settings,
      [key]: !settings[key],
    });
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSettingsChange({
      ...settings,
      confThresh: parseFloat(e.target.value),
    });
  };

  const handleSourceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSettingsChange({
      ...settings,
      cameraSource: e.target.value,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in text-brand-text font-sans">
      <div className="glass-panel p-6 rounded-[4px] space-y-6 bg-white shadow-subtle border border-brand-border">
        <div className="pb-3 border-b border-brand-border flex items-center space-x-2">
          <Settings className="h-4 w-4 text-accent-ioclOrange" />
          <span className="text-xs font-bold tracking-wider text-brand-text uppercase">SAFETY PLATFORM PREFERENCES</span>
        </div>

        {/* Camera Source & Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="glass-card p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-4 shadow-subtle">
            <div className="flex items-center space-x-2 font-sans text-xs text-accent-ioclOrange font-bold mb-2">
              <Eye className="h-3.5 w-3.5" />
              <span>PRIMARY INPUT CAMERA</span>
            </div>
            
            <div className="space-y-2">
              <label className="text-[10px] text-brand-textSec font-bold uppercase">CAMERA INDEX OR SOURCE STREAM</label>
              <input
                type="text"
                value={settings.cameraSource}
                onChange={handleSourceChange}
                placeholder="0 (Webcam) or video path"
                className="w-full glass-input p-2.5 text-xs text-brand-text bg-white border border-brand-border focus:outline-none font-mono cursor-pointer"
              />
            </div>
          </div>

          {/* Model settings */}
          <div className="glass-card p-4 rounded-[4px] bg-brand-bg border border-brand-border space-y-4 shadow-subtle">
            <div className="flex items-center space-x-2 font-sans text-xs text-accent-ioclOrange font-bold mb-2">
              <Sliders className="h-3.5 w-3.5" />
              <span>YOLO MODEL CONFIDENCE SLIDER</span>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] text-brand-textSec font-bold">
                <span>CONFIDENCE THRESHOLD</span>
                <span className="text-accent-ioclOrange font-bold">{(settings.confThresh * 100).toFixed(0)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={settings.confThresh}
                onChange={handleSliderChange}
                className="w-full h-1.5 bg-brand-border rounded-lg appearance-none cursor-pointer accent-accent-ioclOrange"
              />
              <div className="flex justify-between text-[8px] font-sans text-brand-textSec font-bold">
                <span>0.1 (HIGH RECALL)</span>
                <span>0.9 (HIGH PRECISION)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modules Toggles */}
        <div className="glass-card p-5 rounded-[4px] bg-brand-bg border border-brand-border space-y-4 shadow-subtle">
          <div className="flex items-center space-x-2 font-sans text-xs text-accent-ioclOrange pb-2 border-b border-brand-border font-bold">
            <Shield className="h-3.5 w-3.5" />
            <span>ACTIVATED AI HAZARD DETECTORS</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">PPE DETECTION</span>
              <button
                onClick={() => handleToggle('enablePPE')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.enablePPE ? 'bg-accent-ioclOrange' : 'bg-gray-200 border border-brand-border'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.enablePPE ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">FIRE & SMOKE</span>
              <button
                onClick={() => handleToggle('enableFire')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.enableFire ? 'bg-accent-ioclOrange' : 'bg-gray-200 border border-brand-border'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.enableFire ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">RESTRICTED INTRUSION</span>
              <button
                onClick={() => handleToggle('enableZone')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.enableZone ? 'bg-accent-ioclOrange' : 'bg-gray-200 border border-brand-border'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.enableZone ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>
          </div>
        </div>

        {/* Global Alarms and Screenshots Toggles */}
        <div className="glass-card p-5 rounded-[4px] bg-brand-bg border border-brand-border space-y-4 shadow-subtle">
          <div className="flex items-center space-x-2 font-sans text-xs text-accent-ioclOrange pb-2 border-b border-brand-border font-bold">
            <Volume2 className="h-3.5 w-3.5" />
            <span>ALARM COOLDOWNS & SCREENSHOTS</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">AUDIO ALARM SOUND</span>
              <button
                onClick={() => handleToggle('enableAudio')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.enableAudio ? 'bg-accent-ioclOrange' : 'bg-gray-200 border border-brand-border'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.enableAudio ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">SAVE SCREENSHOTS</span>
              <button
                onClick={() => handleToggle('enableScreenshots')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.enableScreenshots ? 'bg-accent-ioclOrange' : 'bg-gray-800'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.enableScreenshots ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-[4px] bg-white border border-brand-border">
              <span className="text-xs text-brand-textSec font-bold">AUTO REPORT GEN</span>
              <button
                onClick={() => handleToggle('autoReport')}
                className={`w-10 h-5 rounded-full transition-all duration-300 relative cursor-pointer ${
                  settings.autoReport ? 'bg-accent-ioclOrange' : 'bg-gray-200 border border-brand-border'
                }`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-all duration-300 ${
                  settings.autoReport ? 'left-5.5' : 'left-0.5'
                }`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
