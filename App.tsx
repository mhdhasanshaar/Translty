import React, { useState, useRef, useEffect } from 'react';
import { useMediaProcessing } from './hooks/useMediaProcessing';
import { useVideoRenderer } from './hooks/useVideoRenderer';
import { OverlaySettings } from './types';
import VideoPreview from './components/video/VideoPreview';
import FrameEditor from './components/editor/FrameEditor';
import StylePanel from './components/editor/StylePanel';
import MotionPanel from './components/editor/MotionPanel';
import { Upload, Wand2, Download, Video, Palette, Clapperboard, Type } from 'lucide-react';

const LANGUAGES = [
  { code: 'ar', name: 'Arabic' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'ja', name: 'Japanese' },
];

const DEFAULT_SETTINGS: OverlaySettings = {
  color: '#d8a234', // Gold
  fontSize: 160,
  verticalOffset: 50,
  glowIntensity: 40,
  glowColor: '#000000',
  letterSpacing: -2,
  animationType: 'zoom',
  delayOffset: 0,
  styleMode: 'karaoke'
};

const App: React.FC = () => {
  // --- Hooks & State ---
  const { 
    videoSrc, setVideoSrc, mediaData, transcription, setTranscription, 
    loading, error, selectedModel, setSelectedModel, 
    targetLang, setTargetLang, handleFileUpload, processTranscription 
  } = useMediaProcessing();

  const [settings, setSettings] = useState<OverlaySettings>(() => {
    const saved = localStorage.getItem('transly_settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  // Ensure Arabic is default if not set
  useEffect(() => {
    if (!mediaData) {
        setTargetLang('Arabic');
    }
  }, [mediaData, setTargetLang]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const { isExporting, exportProgress, handleVideoExport, canvasRef } = useVideoRenderer(videoRef, transcription, settings);

  const [currentTime, setCurrentTime] = useState(0);
  const [activeTab, setActiveTab] = useState<'content' | 'visuals' | 'motion'>('content');

  // --- Effects ---
  useEffect(() => {
    localStorage.setItem('transly_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    let frameId: number;
    const syncTime = () => {
      if (videoRef.current && !videoRef.current.paused && !isExporting) {
        setCurrentTime(videoRef.current.currentTime);
      }
      frameId = requestAnimationFrame(syncTime);
    };
    frameId = requestAnimationFrame(syncTime);
    return () => cancelAnimationFrame(frameId);
  }, [isExporting]);

  // --- Helpers ---
  const updateSetting = (key: keyof OverlaySettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleWordUpdate = (index: number, newWord: string) => {
    const updated = [...transcription];
    updated[index].word = newWord;
    setTranscription(updated);
  };

  const activeWordIndex = transcription.findIndex(w => {
    const t = currentTime + settings.delayOffset;
    return t >= w.start && t <= w.end;
  });

  // --- Phase Logic ---
  const phase = !videoSrc ? 'import' : transcription.length === 0 ? 'setup' : 'studio';

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-[#972587] selection:text-white">
      {/* Hidden Canvas for Export */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Full Screen Loading / Exporting Overlay */}
      {isExporting && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8">
           <div className="w-full max-w-md space-y-8 text-center">
             <div className="relative mx-auto w-32 h-32">
                <div className="absolute inset-0 rounded-full border-4 border-zinc-800"></div>
                <div className="absolute inset-0 rounded-full border-4 border-[#972587] border-t-transparent animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center font-black text-3xl">{Math.round(exportProgress)}%</div>
             </div>
             <div>
               <h2 className="text-2xl font-black uppercase tracking-widest text-white mb-2">Rendering Master</h2>
               <p className="text-zinc-500 text-xs font-mono uppercase">Encoding VP9 Stream • 60 FPS</p>
             </div>
           </div>
        </div>
      )}

      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-40 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 h-16 flex items-center justify-between px-6 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#972587] rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(151,37,135,0.4)]">
             <Video className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-black tracking-tighter italic uppercase">Simah <span className="text-[#d8a234]">Captain</span></span>
        </div>
        
        {phase === 'studio' && (
           <div className="flex items-center gap-3 animate-in fade-in duration-500">
              <button 
                onClick={handleVideoExport}
                className="bg-white hover:bg-zinc-200 text-[#972587] px-6 py-2 rounded-full font-black text-xs uppercase tracking-widest transition-all shadow-lg flex items-center gap-2"
              >
                <Download className="w-3 h-3" />
                Export
              </button>
           </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="pt-24 pb-12 px-4 md:px-8 max-w-[1600px] mx-auto min-h-screen flex flex-col">
        
        {/* PHASE 1: Import */}
        {phase === 'import' && (
           <div className="flex-1 flex flex-col items-center justify-center animate-in zoom-in-95 duration-500">
              <div className="w-full max-w-2xl bg-zinc-900/50 border border-zinc-800 rounded-[3rem] p-12 text-center shadow-2xl backdrop-blur-xl">
                 <div className="w-24 h-24 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
                    <Upload className="w-10 h-10 text-zinc-500" />
                 </div>
                 <h1 className="text-4xl md:text-5xl font-black text-white mb-6 tracking-tighter">Import Footage</h1>
                 <p className="text-zinc-500 uppercase tracking-widest text-xs font-bold mb-10 max-w-md mx-auto leading-relaxed">
                   Upload your raw video to begin the neural transcription process. Supports MP4, MOV, WEBM.
                 </p>
                 <input type="file" accept="video/*" onChange={handleFileUpload} className="hidden" id="main-upload" />
                 <label 
                   htmlFor="main-upload" 
                   className="inline-flex items-center justify-center gap-3 bg-[#972587] hover:bg-[#852075] text-white px-10 py-5 rounded-full font-black text-sm uppercase tracking-widest cursor-pointer transition-transform hover:scale-105 active:scale-95 shadow-[0_0_30px_rgba(151,37,135,0.3)]"
                 >
                   Select Video File
                 </label>
              </div>
           </div>
        )}

        {/* PHASE 2 & 3: Setup & Studio */}
        {(phase === 'setup' || phase === 'studio') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            
            {/* Left Column: Video Preview */}
            <div className="lg:col-span-8 flex flex-col gap-6">
               <VideoPreview 
                 ref={videoRef}
                 videoSrc={videoSrc}
                 transcription={transcription}
                 settings={settings}
                 currentTime={currentTime}
                 onTimeUpdate={setCurrentTime}
                 loading={loading}
                 error={error}
               />

               {/* Setup Controls (Only visible when not yet processed) */}
               {phase === 'setup' && (
                 <div className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 flex flex-wrap gap-8 items-center justify-between animate-in slide-in-from-bottom-8 duration-500">
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">AI Model</label>
                      <div className="flex gap-2 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
                        {/* CHANGED: Replaced Pro 1.5 with Flash 1.5 for stability */}
                        <button onClick={() => setSelectedModel('gemini-1.5-flash')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${selectedModel === 'gemini-1.5-flash' ? 'bg-[#972587] text-white shadow-lg' : 'text-zinc-600 hover:text-zinc-400'}`}>Flash 1.5 (Stable)</button>
                        <button onClick={() => setSelectedModel('gemini-2.0-flash-exp')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${selectedModel === 'gemini-2.0-flash-exp' ? 'bg-[#d8a234] text-black shadow-lg' : 'text-zinc-600 hover:text-zinc-400'}`}>Flash 2.0 (Exp)</button>
                      </div>
                    </div>
                    
                    <div className="h-10 w-px bg-zinc-800 hidden md:block"></div>

                    <div className="flex flex-col gap-2">
                       <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">Target Language</label>
                       <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="bg-zinc-950 border border-zinc-800 text-white text-xs font-bold rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#972587]/50">
                         {LANGUAGES.map(l => <option key={l.code} value={l.name}>{l.name}</option>)}
                       </select>
                    </div>

                    <div className="flex gap-3 ml-auto">
                      <button 
                        onClick={() => processTranscription(false)} 
                        disabled={loading}
                        className="bg-white hover:bg-zinc-200 text-zinc-900 px-6 py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 flex items-center gap-2"
                      >
                        <Wand2 className="w-4 h-4" />
                        Transcribe
                      </button>
                      <button 
                        onClick={() => processTranscription(true)} 
                        disabled={loading}
                        className="bg-[#972587] hover:bg-[#852075] text-white px-6 py-4 rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 shadow-[0_0_20px_rgba(151,37,135,0.3)]"
                      >
                        Translate
                      </button>
                    </div>
                 </div>
               )}
            </div>

            {/* Right Column: Studio Tabs (Only visible in Studio Phase) */}
            {phase === 'studio' && (
              <div className="lg:col-span-4 flex flex-col h-[calc(100vh-140px)] animate-in slide-in-from-right duration-500">
                {/* Tab Header */}
                <div className="flex p-1 bg-zinc-900 rounded-2xl mb-4 border border-zinc-800">
                  <button onClick={() => setActiveTab('content')} className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 transition-all ${activeTab === 'content' ? 'bg-[#972587] text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}>
                    <Type className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Content</span>
                  </button>
                  <button onClick={() => setActiveTab('visuals')} className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 transition-all ${activeTab === 'visuals' ? 'bg-[#972587] text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}>
                    <Palette className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Visuals</span>
                  </button>
                  <button onClick={() => setActiveTab('motion')} className={`flex-1 py-3 rounded-xl flex items-center justify-center gap-2 transition-all ${activeTab === 'motion' ? 'bg-[#972587] text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}>
                    <Clapperboard className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Motion</span>
                  </button>
                </div>

                {/* Tab Content */}
                <div className="flex-1 bg-zinc-900/50 border border-zinc-800 rounded-[2rem] overflow-hidden backdrop-blur-md relative">
                   <div className="absolute inset-0 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700 p-4">
                     {activeTab === 'content' && (
                        <FrameEditor 
                          transcription={transcription}
                          activeWordIndex={activeWordIndex}
                          onWordUpdate={handleWordUpdate}
                          onSeek={(t) => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = t;
                              setCurrentTime(t);
                            }
                          }}
                          onClear={() => {
                             if(confirm('Clear all data?')) {
                               setTranscription([]);
                               setVideoSrc(null);
                             }
                          }}
                        />
                     )}
                     {activeTab === 'visuals' && (
                        <StylePanel settings={settings} updateSetting={updateSetting} />
                     )}
                     {activeTab === 'motion' && (
                        <MotionPanel settings={settings} updateSetting={updateSetting} />
                     )}
                   </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default App;