
import React, { useState, useRef, useEffect } from 'react';
import { processMedia } from './services/geminiService';
import { WordTiming, OverlaySettings, AnimationPreset, SubtitleStyle } from './types';
import SubtitleEngine from './components/KaraokeOverlay';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'Arabic' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'ru', name: 'Russian' },
  { code: 'hi', name: 'Hindi' },
];

const App: React.FC = () => {
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [transcription, setTranscription] = useState<WordTiming[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [targetLang, setTargetLang] = useState('English');
  const [mediaData, setMediaData] = useState<{ base64: string; type: string; file?: File } | null>(null);
  const [selectedModel, setSelectedModel] = useState<'gemini-3-pro-preview' | 'gemini-3-flash-preview'>('gemini-3-pro-preview');

  const videoRef = useRef<HTMLVideoElement>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement>(null);
  const editorScrollRef = useRef<HTMLDivElement>(null);

  const [settings, setSettings] = useState<OverlaySettings>(() => {
    const saved = localStorage.getItem('transly_settings');
    return saved ? JSON.parse(saved) : {
      color: '#fbbf24',
      fontSize: 160, // Increased default significantly
      verticalOffset: 50,
      glowIntensity: 40,
      glowColor: '#000000',
      letterSpacing: -2,
      animationType: 'zoom',
      delayOffset: 0,
      styleMode: 'karaoke'
    };
  });

  const [showSettings, setShowSettings] = useState(true);

  useEffect(() => {
    localStorage.setItem('transly_settings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    const handleKeys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!videoRef.current || isExporting) return;
      if (e.code === 'Space') {
        e.preventDefault();
        videoRef.current.paused ? videoRef.current.play() : videoRef.current.pause();
      }
    };
    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  }, [isExporting]);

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

  const adjTime = currentTime + settings.delayOffset;
  const activeWordIndex = transcription.findIndex(w => adjTime >= w.start && adjTime <= w.end);
  const activeWord = activeWordIndex !== -1 ? transcription[activeWordIndex].word : "-";

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setVideoSrc(URL.createObjectURL(file));
    const reader = new FileReader();
    reader.onload = () => setMediaData({ base64: (reader.result as string).split(',')[1], type: file.type, file });
    reader.readAsDataURL(file);
  };

  const handleProcess = async (language?: string) => {
    if (!mediaData) return setError("Import media first.");
    setLoading(true);
    setError(null);
    try {
      const result = await processMedia(mediaData.base64, mediaData.type, language, selectedModel);
      setTranscription(result.transcription);
    } catch (err) { setError("AI Processing Error."); }
    finally { setLoading(false); }
  };

  const handleDataExport = () => {
    if (transcription.length === 0) return;
    const blob = new Blob([JSON.stringify(transcription, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transly_metadata.json`;
    a.click();
  };

  const handleVideoExport = async () => {
    if (!videoRef.current || transcription.length === 0) return;
    const video = videoRef.current;
    const canvas = exportCanvasRef.current;
    if (!canvas) return;

    setIsExporting(true);
    setExportProgress(0);
    
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const stream = canvas.captureStream(60);
    const audioCtx = new AudioContext();
    const source = audioCtx.createMediaElementSource(video);
    const destination = audioCtx.createMediaStreamDestination();
    source.connect(destination);
    source.connect(audioCtx.destination);
    
    const combinedStream = new MediaStream([
      ...stream.getVideoTracks(),
      ...destination.stream.getAudioTracks()
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm;codecs=vp9' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transly_studio_master.mp4`;
      a.click();
      setIsExporting(false);
      video.muted = false;
    };

    video.currentTime = 0;
    video.muted = true;
    
    await new Promise(r => video.onseeked = r);
    recorder.start();
    video.play();

    const renderLoop = () => {
      if (video.paused || video.ended) {
        recorder.stop();
        return;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const time = video.currentTime + settings.delayOffset;
      setExportProgress((video.currentTime / video.duration) * 100);

      const sub = getSubtitleAtTime(time);
      if (sub) {
        ctx.save();
        
        // FONT SCALING FIX - MASSIVELY INCREASED
        // We use a reference height of 720px for the scaling factor
        const responsiveFontSize = (settings.fontSize / 720) * canvas.height;
        
        ctx.font = `900 ${responsiveFontSize}px "Inter", "system-ui", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const yPos = (settings.verticalOffset / 100) * canvas.height;
        const xPos = canvas.width / 2;
        
        // Dynamic Glow
        ctx.shadowColor = settings.glowColor || '#000000';
        ctx.shadowBlur = (settings.glowIntensity / 200) * responsiveFontSize;
        
        // Hard Stroke for maximum readability
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = responsiveFontSize * 0.12;
        ctx.lineJoin = 'round';
        ctx.strokeText(sub.text.toUpperCase(), xPos, yPos);

        // Main Text Fill
        ctx.fillStyle = settings.color;
        ctx.fillText(sub.text.toUpperCase(), xPos, yPos);
        
        ctx.restore();
      }

      requestAnimationFrame(renderLoop);
    };

    renderLoop();
  };

  const getSubtitleAtTime = (time: number) => {
    if (settings.styleMode === 'karaoke') {
      const word = transcription.find(w => time >= w.start && time <= w.end);
      return word ? { text: word.word, key: word.start } : null;
    }
    
    const gap = settings.styleMode === 'per-line' ? 0.8 : 0.4;
    const maxWords = settings.styleMode === 'per-line' ? 6 : 3;
    let currentLine: WordTiming[] = [];
    
    for (let i = 0; i < transcription.length; i++) {
      const w = transcription[i];
      const prev = transcription[i-1];
      const shouldBreak = prev && (w.start - prev.end > gap || currentLine.length >= maxWords);
      
      if (shouldBreak) {
        if (time >= currentLine[0].start && time <= currentLine[currentLine.length-1].end) {
          return { text: currentLine.map(x => x.word).join(' '), key: currentLine[0].start };
        }
        currentLine = [w];
      } else {
        currentLine.push(w);
      }
    }
    if (currentLine.length > 0 && time >= currentLine[0].start && time <= currentLine[currentLine.length-1].end) {
      return { text: currentLine.map(x => x.word).join(' '), key: currentLine[0].start };
    }
    return null;
  };

  const updateSetting = (key: keyof OverlaySettings, value: any) => setSettings(prev => ({ ...prev, [key]: value }));
  const handleWordEdit = (index: number, newWord: string) => {
    const updated = [...transcription];
    updated[index].word = newWord;
    setTranscription(updated);
  };
  const seekToWord = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const animationPresets: { value: AnimationPreset; label: string }[] = [
    { value: 'zoom', label: 'Zoom' }, { value: 'slideUp', label: 'Slide Up' }, 
    { value: 'slideDown', label: 'Slide Down' }, { value: 'pop', label: 'Pop' }, 
    { value: 'bounce', label: 'Bounce' }, { value: 'none', label: 'None' }
  ];

  const engineStyles: { value: SubtitleStyle; label: string }[] = [
    { value: 'karaoke', label: 'Word (Karaoke)' },
    { value: 'phrase', label: 'Smart Phrase' },
    { value: 'per-line', label: 'Line (SRT)' }
  ];

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center p-4 md:p-8 select-none">
      <canvas ref={exportCanvasRef} className="hidden" />

      {isExporting && (
        <div className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-8 text-center">
          <div className="w-full max-w-lg space-y-12">
            <div className="relative">
              <div className="w-48 h-48 border-8 border-yellow-500/10 border-t-yellow-500 rounded-full mx-auto animate-spin shadow-[0_0_60px_rgba(234,179,8,0.3)]"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-4xl font-black text-white">{Math.round(exportProgress)}%</span>
              </div>
            </div>
            <div className="space-y-4">
              <h2 className="text-5xl font-black text-white uppercase tracking-tighter italic">Studio Export</h2>
              <p className="text-zinc-500 font-black text-xs uppercase tracking-[0.5em] animate-pulse">Encoding High-Definition Frame Map</p>
            </div>
          </div>
        </div>
      )}

      <header className="w-full max-w-7xl mb-8 flex flex-col md:flex-row justify-between items-end gap-4">
        <div>
          <h1 className="text-4xl md:text-6xl font-black bg-gradient-to-r from-yellow-400 via-orange-500 to-yellow-400 bg-clip-text text-transparent bg-[length:200%_auto] animate-gradient-x tracking-tighter">
            TRANSLY STUDIO
          </h1>
          <p className="text-zinc-600 mt-1 font-black text-[10px] tracking-[0.6em] uppercase flex items-center gap-2">
            Native Multi-Lingual Engine
          </p>
        </div>
        
        <div className="flex flex-wrap gap-4 items-center">
          <button onClick={handleVideoExport} disabled={transcription.length === 0} className="bg-yellow-500 hover:bg-yellow-400 text-black px-8 py-3 rounded-full font-black text-xs uppercase tracking-widest transition-all shadow-2xl flex items-center gap-3">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
            Render Video
          </button>
          <button onClick={handleDataExport} disabled={transcription.length === 0} className="bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest transition-all border border-zinc-700">
            Export JSON
          </button>
          <button onClick={() => setShowSettings(!showSettings)} className={`px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest transition-all border ${showSettings ? 'bg-zinc-700 text-white border-zinc-600' : 'bg-zinc-800 text-zinc-400 border-zinc-700'}`}>
            {showSettings ? 'Close controls' : 'Open controls'}
          </button>
          <input type="file" accept="video/*" onChange={handleFileUpload} className="hidden" id="file-upload" />
          <label htmlFor="file-upload" className="bg-white text-black px-8 py-3 rounded-full font-black text-xs uppercase tracking-widest transition-all cursor-pointer shadow-2xl">
            Import
          </label>
        </div>
      </header>

      <div className="w-full max-w-7xl mb-8 p-6 bg-zinc-900/50 border border-zinc-800 rounded-[2rem] flex flex-col md:flex-row items-center justify-between gap-6 backdrop-blur-md">
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-black text-white uppercase tracking-widest">Model Pipeline</h3>
          <div className="flex items-center gap-2 mt-2">
             <button onClick={() => setSelectedModel('gemini-3-pro-preview')} className={`text-[9px] font-black uppercase px-3 py-1.5 rounded-full transition-all border ${selectedModel === 'gemini-3-pro-preview' ? 'bg-blue-500 text-white border-blue-400' : 'bg-zinc-800 text-zinc-500 border-zinc-700'}`}>
               PRO (Precision)
             </button>
             <button onClick={() => setSelectedModel('gemini-3-flash-preview')} className={`text-[9px] font-black uppercase px-3 py-1.5 rounded-full transition-all border ${selectedModel === 'gemini-3-flash-preview' ? 'bg-yellow-500 text-black border-yellow-400' : 'bg-zinc-800 text-zinc-500 border-zinc-700'}`}>
               FLASH (Speed)
             </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button onClick={() => handleProcess()} disabled={!mediaData || loading} className="px-8 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full font-black text-[10px] uppercase tracking-[0.2em] transition-all disabled:opacity-20 flex items-center gap-3">
             <div className={`w-2.5 h-2.5 rounded-full ${selectedModel === 'gemini-3-flash-preview' ? 'bg-yellow-500' : 'bg-blue-500'} animate-pulse`}></div>
             Transcribe
          </button>
          <div className="h-10 w-px bg-zinc-800 hidden md:block"></div>
          <div className="flex items-center gap-3">
            <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="bg-zinc-800 border border-zinc-700 text-white text-[10px] font-black uppercase rounded-full px-5 py-4 focus:outline-none focus:ring-2 focus:ring-yellow-500/50">
              {LANGUAGES.map(l => <option key={l.code} value={l.name}>{l.name}</option>)}
            </select>
            <button onClick={() => handleProcess(targetLang)} disabled={!mediaData || loading} className="px-10 py-4 bg-yellow-500 hover:bg-yellow-400 text-black rounded-full font-black text-[10px] uppercase tracking-[0.2em] transition-all disabled:opacity-20 shadow-xl">
               Translate
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="w-full max-w-7xl mb-4 p-5 bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest text-center rounded-2xl">
          {error}
        </div>
      )}

      <main className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 mb-20">
        <div className={`${showSettings ? 'lg:col-span-8' : 'lg:col-span-12'} transition-all duration-700`}>
          <div className="relative aspect-video bg-black rounded-[2.5rem] overflow-hidden shadow-[0_60px_120px_rgba(0,0,0,0.9)] border-[6px] border-zinc-900">
            {videoSrc ? (
              <>
                <video ref={videoRef} src={videoSrc} className="w-full h-full object-contain" onSeeked={() => setCurrentTime(videoRef.current?.currentTime || 0)} crossOrigin="anonymous" controls />
                {!loading && transcription.length > 0 && !isExporting && <SubtitleEngine currentTime={currentTime} transcription={transcription} settings={settings} />}
                {loading && (
                   <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-8 backdrop-blur-xl">
                      <div className="w-24 h-24 border-[8px] border-yellow-500/5 border-t-yellow-500 rounded-full animate-spin"></div>
                      <div className="text-xl font-black text-white uppercase tracking-[0.5em] animate-pulse">Running Neural Sync...</div>
                   </div>
                )}
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-900 gap-6">
                <div className="w-24 h-24 border-8 border-zinc-900/50 rounded-full flex items-center justify-center opacity-10"><svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24"><path d="M10 8l6 4-6 4V8z"/></svg></div>
                <p className="uppercase font-black tracking-[1em] text-[10px] opacity-20">Awaiting Source Material</p>
              </div>
            )}
          </div>
          
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
             <div className="bg-zinc-900/40 p-6 rounded-[2rem] border border-zinc-800/50 backdrop-blur-md shadow-xl">
                <p className="text-[10px] text-zinc-600 font-black uppercase mb-1 tracking-widest">Master Time</p>
                <p className="text-3xl font-mono font-black text-white">{currentTime.toFixed(3)}s</p>
             </div>
             <div className="bg-zinc-900/40 p-6 rounded-[2rem] border border-zinc-800/50 backdrop-blur-md shadow-xl">
                <p className="text-[10px] text-zinc-600 font-black uppercase mb-1 tracking-widest">Active Word</p>
                <p className="text-3xl font-black text-yellow-500 truncate" style={{ direction: 'rtl' }}>{activeWord}</p>
             </div>
             <div className="bg-zinc-900/40 p-6 rounded-[2rem] border border-zinc-800/50 backdrop-blur-md shadow-xl">
                <p className="text-[10px] text-zinc-600 font-black uppercase mb-1 tracking-widest">Style Pattern</p>
                <p className="text-3xl font-black text-white uppercase">{settings.styleMode.split('-')[0]}</p>
             </div>
             <div className="bg-zinc-900/40 p-6 rounded-[2rem] border border-zinc-800/50 backdrop-blur-md shadow-xl">
                <p className="text-[10px] text-zinc-600 font-black uppercase mb-1 tracking-widest">Studio Build</p>
                <p className="text-3xl font-black text-zinc-700">3.2.1</p>
             </div>
          </div>

          <div className="mt-10 bg-zinc-900/60 border border-zinc-800/60 rounded-[3rem] p-10 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-base font-black text-white uppercase tracking-[0.4em] flex items-center gap-4">
                <div className="w-2 h-8 bg-yellow-500 rounded-full shadow-[0_0_15px_rgba(234,179,8,0.5)]"></div>
                Frame Editor
              </h2>
              <div className="text-[11px] font-black text-zinc-500 uppercase tracking-widest bg-zinc-800 px-4 py-2 rounded-full border border-zinc-700">
                {transcription.length} Tokens
              </div>
            </div>

            <div ref={editorScrollRef} className="max-h-[500px] overflow-y-auto pr-6 scrollbar-thin scrollbar-thumb-zinc-700 space-y-3 pb-10">
              {transcription.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {transcription.map((item, idx) => {
                    const isActive = idx === activeWordIndex;
                    return (
                      <div key={`${idx}-${item.start}`} className={`group relative flex flex-col p-3 rounded-[1.5rem] border-2 transition-all duration-300 ${isActive ? 'bg-yellow-500/10 border-yellow-500 shadow-[0_0_40px_rgba(234,179,8,0.1)]' : 'bg-zinc-800/20 border-transparent hover:border-zinc-800'}`}>
                        <div className="flex justify-between items-center mb-2 px-1">
                          <button onClick={() => seekToWord(item.start)} className="text-[9px] font-mono text-zinc-600 hover:text-white transition-colors">{item.start.toFixed(2)}s</button>
                        </div>
                        <input type="text" value={item.word} onChange={(e) => handleWordEdit(idx, e.target.value)} className={`bg-transparent border-none text-lg font-black w-full focus:ring-0 focus:outline-none px-1 rounded-xl transition-all ${isActive ? 'text-yellow-400' : 'text-zinc-300'}`} style={{ direction: 'rtl' }} />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-80 flex flex-col items-center justify-center text-zinc-900 border-4 border-dashed border-zinc-900 rounded-[3rem]">
                  <p className="text-sm font-black uppercase tracking-[1em] opacity-30">Awaiting Neural Sequence</p>
                </div>
              )}
            </div>
            
            <div className="mt-10 pt-10 border-t border-zinc-800/50 flex flex-col md:flex-row gap-6 justify-between items-center">
              <p className="text-[11px] text-zinc-600 font-black uppercase tracking-widest italic">[Space] Play/Pause • [Click Time] Seek Token</p>
              <button onClick={() => { localStorage.removeItem('transly_active_transcript'); window.location.reload(); }} className="text-[11px] font-black text-zinc-700 hover:text-red-500 uppercase tracking-widest transition-colors flex items-center gap-2">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                Wipe Buffer
              </button>
            </div>
          </div>
        </div>

        {showSettings && (
          <div className="lg:col-span-4 space-y-6 animate-in slide-in-from-right duration-700">
            <div className="bg-zinc-900/95 border border-zinc-800 rounded-[3rem] p-10 shadow-2xl overflow-y-auto max-h-[90vh] scrollbar-thin scrollbar-thumb-zinc-800 backdrop-blur-3xl">
              <h2 className="text-xl font-black text-white mb-10 border-b border-zinc-800 pb-8 flex justify-between items-center tracking-tighter italic">
                STUDIO DESIGNER
                <span className="text-[10px] text-yellow-500 bg-yellow-500/10 px-4 py-2 rounded-full font-black uppercase tracking-tighter ring-1 ring-yellow-500/20">Active</span>
              </h2>

              <div className="space-y-12">
                <div className="bg-blue-600/5 border border-blue-500/10 p-8 rounded-[2rem] space-y-6 shadow-inner">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Temporal Sync</label>
                    <span className="text-sm font-mono text-blue-300 bg-blue-500/10 px-3 py-1 rounded-lg">{settings.delayOffset > 0 ? '+' : ''}{settings.delayOffset.toFixed(2)}s</span>
                  </div>
                  <input type="range" min="-2" max="2" step="0.01" value={settings.delayOffset} onChange={(e) => updateSetting('delayOffset', parseFloat(e.target.value))} className="w-full h-2.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                </div>

                <div className="space-y-6">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block">Rendering Mode</label>
                  <div className="grid grid-cols-1 gap-3">
                    {engineStyles.map(s => (
                      <button key={s.value} onClick={() => updateSetting('styleMode', s.value)} className={`py-5 px-5 rounded-[1.5rem] text-[11px] font-black uppercase tracking-widest transition-all border ${settings.styleMode === s.value ? 'bg-yellow-500 text-black border-yellow-400 shadow-[0_10px_40px_rgba(234,179,8,0.3)]' : 'bg-zinc-800 text-zinc-500 border-zinc-800 hover:border-zinc-700'}`}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block">Entry Dynamics</label>
                  <div className="grid grid-cols-2 gap-4">
                    {animationPresets.map(p => (
                      <button key={p.value} onClick={() => updateSetting('animationType', p.value)} className={`py-4 px-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border ${settings.animationType === p.value ? 'bg-white text-black border-white shadow-xl' : 'bg-zinc-800 text-zinc-500 border-zinc-800'}`}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                   <div className="flex justify-between items-center"><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Vertical Position</label><span className="text-[11px] font-mono text-yellow-500">{settings.verticalOffset}%</span></div>
                   <input type="range" min="10" max="90" step="1" value={settings.verticalOffset} onChange={(e) => updateSetting('verticalOffset', parseInt(e.target.value))} className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-yellow-500" />
                </div>

                <div className="space-y-6">
                   <div className="flex justify-between items-center"><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Font Size Scale</label><span className="text-[11px] font-mono text-yellow-500">{settings.fontSize}px</span></div>
                   <input type="range" min="20" max="1000" step="1" value={settings.fontSize} onChange={(e) => updateSetting('fontSize', parseInt(e.target.value))} className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-yellow-500" />
                </div>

                <div className="space-y-6">
                   <div className="flex justify-between items-center"><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Kerning</label><span className="text-[11px] font-mono text-yellow-500">{settings.letterSpacing}px</span></div>
                   <input type="range" min="-30" max="60" step="1" value={settings.letterSpacing} onChange={(e) => updateSetting('letterSpacing', parseInt(e.target.value))} className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-yellow-500" />
                </div>

                <div className="space-y-6">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block">Text Palette</label>
                  <div className="flex gap-5">
                    <input type="color" value={settings.color} onChange={(e) => updateSetting('color', e.target.value)} className="w-full h-16 rounded-[1.5rem] bg-zinc-800 border-none cursor-pointer p-2 shadow-2xl" />
                    <input type="text" value={settings.color} onChange={(e) => updateSetting('color', e.target.value)} className="bg-zinc-800/50 border border-zinc-800 text-white text-[11px] font-mono px-5 rounded-[1.5rem] w-40 text-center uppercase tracking-widest" />
                  </div>
                </div>

                <div className="space-y-6">
                   <div className="flex justify-between items-center"><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Glow Intensity</label><span className="text-[11px] font-mono text-yellow-500">{settings.glowIntensity}</span></div>
                   <input type="range" min="0" max="200" step="1" value={settings.glowIntensity} onChange={(e) => updateSetting('glowIntensity', parseInt(e.target.value))} className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-yellow-500" />
                </div>

                <div className="space-y-6">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block">Glow Temperature</label>
                  <input type="color" value={settings.glowColor.startsWith('rgba') ? '#000000' : settings.glowColor} onChange={(e) => updateSetting('glowColor', e.target.value)} className="w-full h-16 rounded-[1.5rem] bg-zinc-800 border-none cursor-pointer p-2 shadow-2xl" />
                </div>

                <button onClick={() => setSettings({ color: '#fbbf24', fontSize: 160, verticalOffset: 50, glowIntensity: 40, glowColor: '#000000', letterSpacing: -2, animationType: 'zoom', delayOffset: 0, styleMode: 'karaoke' })} className="w-full py-6 bg-zinc-800 hover:bg-zinc-700 text-zinc-600 hover:text-white text-[11px] font-black rounded-[2.5rem] transition-all border border-zinc-800 uppercase tracking-[0.5em] italic">
                  Factory Reset Studio
                </button>
              </div>
            </div>
            
            <div className="bg-yellow-500/5 border border-yellow-500/10 p-10 rounded-[3rem] text-center shadow-2xl">
              <p className="text-[10px] font-black text-yellow-500/40 uppercase tracking-[0.4em] mb-4">Mastering Engine</p>
              <p className="text-[11px] leading-relaxed text-zinc-500 font-bold uppercase tracking-widest italic">Optimized for high-fidelity native language delivery.</p>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto py-12 text-zinc-800 text-[10px] font-black uppercase tracking-[1em] opacity-40">
        Transly Studio • Native Master • V3.2.1
      </footer>
    </div>
  );
};

export default App;
