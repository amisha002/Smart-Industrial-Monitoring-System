import React, { useState } from 'react';
import { Upload, FileImage, FileVideo, Sparkles, Terminal, AlertTriangle, Cpu, Maximize2, X } from 'lucide-react';

export const PlaygroundPage: React.FC = () => {
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [modelMode, setModelMode] = useState<'ppe' | 'fire' | 'zone' | 'all'>('all');
  const [confThresh, setConfThresh] = useState<number>(0.35);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  


  // States for results
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [resultVideoUrl, setResultVideoUrl] = useState<string | null>(null);
  const [detectionsLog, setDetectionsLog] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setResultImage(null);
    setResultVideoUrl(null);
    setDetectionsLog([]);

    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  // Submit test to backend
  const handleRunTest = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    setResultImage(null);
    setResultVideoUrl(null);
    setDetectionsLog([]);

    const formData = new FormData();
    formData.append('modelMode', modelMode);
    formData.append('confThresh', confThresh.toString());

    if (selectedFile) {
      formData.append('file', selectedFile);
    }

    const endpoint = mediaType === 'image' ? '/playground/test-image' : '/playground/test-video';

    try {
      const response = await fetch(`http://localhost:8000${endpoint}`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const data = await response.json();
      if (data.error) {
        setErrorMsg(data.error);
      } else {
        if (mediaType === 'image') {
          setResultImage(data.annotated_image);
        } else {
          setResultVideoUrl(data.video_url);
        }
        setDetectionsLog(data.detections || []);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to connect to backend api');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-brand-text font-sans">
      
      {/* Parameters Header Control Panel */}
      <div className="glass-panel p-4 rounded-[4px] bg-white border border-brand-border shadow-subtle grid grid-cols-1 md:grid-cols-4 gap-4">
        
        <div className="space-y-1">
          <label className="text-[9px] font-bold text-brand-textSec uppercase">1. MEDIA TYPE</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                setMediaType('image');
                setSelectedFile(null);
                setPreviewUrl(null);
                setResultImage(null);
                setResultVideoUrl(null);
                setDetectionsLog([]);
              }}
              className={`py-1.5 rounded-[3px] text-xs font-bold border transition cursor-pointer flex items-center justify-center space-x-1.5 ${
                mediaType === 'image'
                  ? 'bg-accent-ioclOrange text-white border-accent-ioclOrange'
                  : 'bg-white border-brand-border text-brand-textSec hover:bg-brand-bg'
              }`}
            >
              <FileImage className="h-3.5 w-3.5" />
              <span>TEST IMAGE</span>
            </button>
            <button
              onClick={() => {
                setMediaType('video');
                setSelectedFile(null);
                setPreviewUrl(null);
                setResultImage(null);
                setResultVideoUrl(null);
                setDetectionsLog([]);
              }}
              className={`py-1.5 rounded-[3px] text-xs font-bold border transition cursor-pointer flex items-center justify-center space-x-1.5 ${
                mediaType === 'video'
                  ? 'bg-accent-ioclOrange text-white border-accent-ioclOrange'
                  : 'bg-white border-brand-border text-brand-textSec hover:bg-brand-bg'
              }`}
            >
              <FileVideo className="h-3.5 w-3.5" />
              <span>TEST VIDEO</span>
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-bold text-brand-textSec uppercase">2. DETECTION PROFILE</label>
          <select
            value={modelMode}
            onChange={(e: any) => setModelMode(e.target.value)}
            className="w-full glass-input p-1.5 text-xs text-brand-text focus:outline-none bg-white border border-brand-border rounded-[3px]"
          >
            <option value="all">All Modules Combined</option>
            <option value="ppe">PPE Compliance Only</option>
            <option value="fire">Fire & Smoke Only</option>
            <option value="zone">Restricted Zone Only</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-bold text-brand-textSec uppercase">3. CONFIDENCE THRESHOLD ({Math.round(confThresh * 100)}%)</label>
          <input
            type="range"
            min="0.1"
            max="0.9"
            step="0.05"
            value={confThresh}
            onChange={(e) => setConfThresh(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-brand-border rounded-lg appearance-none cursor-pointer accent-accent-ioclOrange mt-3"
          />
        </div>

        <div className="flex items-end">
          <button
            onClick={handleRunTest}
            disabled={isLoading || !selectedFile}
            className="w-full bg-accent-blue hover:bg-blue-800 text-white font-sans text-xs font-bold py-2 rounded-[3px] transition disabled:opacity-50 border-none cursor-pointer flex items-center justify-center space-x-1.5 shadow-sm"
          >
            <Sparkles className="h-3.5 w-3.5 text-white" />
            <span>RUN MODEL INFERENCE</span>
          </button>
        </div>

      </div>

      {/* Main Testing Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Side: Upload / Source View */}
        <div className="glass-panel p-5 rounded-[4px] bg-white border border-brand-border shadow-subtle flex flex-col space-y-4">
          <div className="pb-3 border-b border-brand-border flex items-center justify-between text-xs font-bold uppercase">
            <span className="text-brand-text">Source Content</span>
            <span className="text-[10px] text-accent-ioclOrange">Input Frame</span>
          </div>

          {/* Upload Drag & Drop Area */}
          <div className="border border-dashed border-brand-border rounded-[4px] p-6 flex flex-col items-center justify-center text-center bg-brand-bg/30 relative min-h-[220px]">
            <input
              type="file"
              accept={mediaType === 'image' ? '.png,.jpg,.jpeg,.webp,.gif,image/*' : '*/*'}
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer z-30 w-full h-full"
            />
            {selectedFile ? (
              <>
                <div className="h-8 w-8 rounded-full bg-accent-green/10 flex items-center justify-center mb-2">
                  <span className="text-accent-green font-bold text-sm">✓</span>
                </div>
                <span className="text-xs font-bold text-accent-green">File Loaded Successfully</span>
                <span className="text-[10px] text-brand-text font-mono mt-1 max-w-[200px] truncate">
                  {selectedFile.name}
                </span>
                <span className="text-[9px] text-brand-textSec mt-0.5">
                  Size: {(selectedFile.size / 1024).toFixed(1)} KB
                </span>
                <span className="text-[9px] text-accent-blue mt-3 underline pointer-events-none">
                  Click or drag to replace file
                </span>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-brand-textSec opacity-40 mb-2" />
                <span className="text-xs font-bold text-brand-text">Drag and drop file here</span>
                <span className="text-[10px] text-brand-textSec mt-1">
                  Supports {mediaType === 'image' ? 'PNG, JPG, JPEG' : 'MP4, AVI, MOV'} files
                </span>
                <span className="text-xs font-bold text-accent-blue mt-3 border border-accent-blue/30 bg-accent-blue/5 px-2.5 py-1 rounded-[3px] hover:bg-accent-blue/10 transition z-20 pointer-events-none">
                  Browse Files
                </span>
              </>
            )}
          </div>

          {/* Preview Window */}
          {previewUrl && (
            <div className="space-y-2">
              <span className="text-[9px] font-bold text-brand-textSec uppercase tracking-wider block">Selected Source Preview:</span>
              <div className="relative aspect-video rounded-[3px] border border-brand-border bg-black overflow-hidden flex items-center justify-center">
                {mediaType === 'image' ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-contain" />
                ) : (
                  <video src={previewUrl} controls className="w-full h-full object-contain" />
                )}
              </div>
            </div>
          )}

        </div>

        {/* Right Side: Inference Output Results */}
        <div className="glass-panel p-5 rounded-[4px] bg-white border border-brand-border shadow-subtle flex flex-col space-y-4">
          <div className="pb-3 border-b border-brand-border flex items-center justify-between text-xs font-bold uppercase">
            <span className="text-brand-text">Inference Result</span>
            <div className="flex items-center space-x-2">
              {(resultImage || resultVideoUrl) && (
                <button
                  onClick={() => setIsFullscreen(true)}
                  className="px-2 py-0.5 border border-brand-border bg-white hover:bg-brand-bg text-brand-textSec hover:text-brand-text rounded-[3px] text-[9px] font-sans font-bold flex items-center space-x-1 cursor-pointer transition"
                  title="View Fullscreen"
                >
                  <Maximize2 className="h-2.5 w-2.5" />
                  <span>FULLSCREEN</span>
                </button>
              )}
              <span className="text-[10px] text-accent-blue font-mono">Output Frame</span>
            </div>
          </div>

          <div className="relative aspect-video rounded-[3px] border border-brand-border bg-neutral-950 overflow-hidden flex items-center justify-center min-h-[300px]">
            {isLoading ? (
              <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center text-white p-6 z-10 select-none">
                <Cpu className="h-10 w-10 text-accent-ioclOrange mb-3 animate-spin" />
                <span className="text-xs font-sans font-bold uppercase tracking-wider text-gray-200">RUNNING MODEL INFERENCE...</span>
                <span className="text-[10px] text-gray-500 font-sans mt-1.5">
                  {mediaType === 'image' ? 'Compiling YOLO11 layers...' : 'Writing buffer frames to video stream...'}
                </span>
              </div>
            ) : errorMsg ? (
              <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center text-white p-6 z-10 select-none">
                <AlertTriangle className="h-10 w-10 text-accent-red mb-3 opacity-60" />
                <span className="text-xs font-sans font-bold uppercase tracking-wider text-accent-red">INFERENCE ERROR</span>
                <span className="text-[10px] text-gray-400 font-sans mt-1 text-center max-w-xs">{errorMsg}</span>
              </div>
            ) : resultImage ? (
              <img src={resultImage} alt="Annotated Output" className="w-full h-full object-contain" />
            ) : resultVideoUrl ? (
              <video key={resultVideoUrl} src={resultVideoUrl} controls autoPlay loop className="w-full h-full object-contain" />
            ) : (
              <div className="absolute inset-0 bg-neutral-900 flex flex-col items-center justify-center text-gray-500 text-xs p-6 select-none">
                <span>Annotated output will be rendered here.</span>
                <span className="text-[10px] text-gray-600 mt-1">Select a source and click Run Model Inference.</span>
              </div>
            )}
          </div>

          {/* PLAYGROUND DIAGNOSTICS & HAZARD LOG (relocated near output) */}
          <div className="space-y-2 mt-2">
            <div className="pb-2 border-b border-brand-border flex items-center space-x-2 text-[10px] font-bold uppercase text-brand-text">
              <Terminal className="h-3.5 w-3.5 text-accent-ioclOrange" />
              <span>PLAYGROUND DIAGNOSTICS & HAZARD LOG</span>
            </div>
            
            <div className="font-mono text-[10px] text-accent-green space-y-1 p-2.5 rounded-[3px] bg-[#1E293B] border border-brand-border min-h-[120px] max-h-[180px] overflow-y-auto">
              {detectionsLog.length === 0 ? (
                <div className="text-gray-500 select-none">
                  [SYSTEM] Ready. Waiting for offline model analysis execution.
                </div>
              ) : (
                detectionsLog.map((log, idx) => (
                  <div key={idx} className="flex items-start space-x-1.5">
                    <span className="text-accent-ioclOrange font-bold shrink-0">[DETECTED]</span>
                    <span>{log}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Fullscreen Output Viewer Modal Overlay */}
      {isFullscreen && (resultImage || resultVideoUrl) && (
        <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-[9999] p-6 animate-fade-in">
          {/* Close button & header */}
          <div className="absolute top-4 right-4">
            <button
              onClick={() => setIsFullscreen(false)}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition border-none cursor-pointer flex items-center justify-center"
              title="Close Fullscreen"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Fullscreen Content Area */}
          <div className="w-full h-full max-w-5xl max-h-[85vh] flex items-center justify-center">
            {resultImage ? (
              <img src={resultImage} alt="Annotated Fullscreen" className="w-full h-full object-contain rounded-[4px]" />
            ) : (
              <video src={resultVideoUrl!} controls autoPlay loop className="w-full h-full object-contain rounded-[4px]" />
            )}
          </div>
          
          <div className="mt-4 text-center">
            <span className="text-xs text-gray-400 font-sans uppercase tracking-wider font-bold">
              Model Playground Fullscreen Output
            </span>
          </div>
        </div>
      )}

    </div>
  );
};
