
import React, { useState, useRef, useEffect } from 'react';
import { processMedia } from './services/geminiService';
import { WordTiming, OverlaySettings, AnimationPreset, SubtitleStyle } from './types';
import SubtitleEngine from './components/KaraokeOverlay';
// Importing specifically from the named import if available
import * as ArabicReshaperModule from 'arabic-reshaper';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'Arabic' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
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

  const [settings, setSettings] = useState<OverlaySettings>(() => {
    const saved = localStorage.getItem('transly_settings_v2');
    return saved ? JSON.parse(saved) : {
      color: '#fbbf24',
      fontSize: 160,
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
    localStorage.setItem('transly_settings_v2', JSON.stringify(settings));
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

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setVideoSrc(URL.createObjectURL(file));
    const reader = new FileReader();
    reader.onload = () => setMediaData({ base64: (reader.result as string).split(',')[1], type: file.type, file });
    reader.readAsDataURL(file);
  };

  const handleProcess = async (language?: string) => {
    if (!mediaData) return setError("Please upload a video first.");
    setLoading(true);
    setError(null);
    try {
      const result = await processMedia(mediaData.base64, mediaData.type, language, selectedModel);
      if (result && result.transcription) {
        setTranscription(result.transcription);
      } else {
        throw new Error("Invalid response format from AI");
      }
    } catch (err: any) { 
      setError("AI Error: " + (err.message || "Failed to process video")); 
    } finally { setLoading(false); }
  };

  const handleVideoExport = async () => {
    if (!videoRef.current || transcription.length === 0) return;
    const video = videoRef.current;
    const canvas = exportCanvasRef.current;
    if (!canvas) return;

    setIsExporting(true);
    setExportProgress(0);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    video.currentTime = 0;
    video.play();

    // Setup recorder
    const stream = canvas.captureStream(60);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exported_video.webm`;
      a.click();
      setIsExporting(false);
    };
    recorder.start();

    const renderLoop = () => {
      if (video.paused || video.ended) {
        recorder.stop();
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      setExportProgress((video.currentTime / video.duration) * 100);
      
      const time = video.currentTime + settings.delayOffset;
      const active = transcription.find(w => time >= w.start && time <= w.end);
      
      if (active) {
        ctx.save();
        const fSize = (settings.fontSize / 720) * canvas.height;
        ctx.font = `900 ${fSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = settings.color;
        
        let wordText = active.word;
        // Robust Arabic Check and Reshape
        if (/[\u0600-\u06FF]/.test(wordText)) {
          try {
            // @ts-ignore
            const reshaper = ArabicReshaperModule.default || ArabicReshaperModule;
            if (typeof reshaper.convertArabic === 'function') wordText = reshaper.convertArabic(wordText);
            else if (typeof reshaper === 'function') wordText = reshaper(wordText);
          } catch(e) {}
        }

        ctx.fillText(wordText, canvas.width / 2, (settings.verticalOffset / 100) * canvas.height);
        ctx.restore();
      }
      requestAnimationFrame(renderLoop);
    };
    renderLoop();
  };

  return (
    <div className="min-h-screen bg-zinc-950 p-4 md:p-10 flex flex-col items-center">
      <canvas ref={exportCanvasRef} className="hidden" />
      
      {isExporting && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center">
          <div className="text-yellow-500 text-4xl font-black mb-4">{Math.round(exportProgress)}%</div>
          <div className="text-white uppercase tracking-widest text-xs">Exporting Master...</div>
        </div>
      )}

      <div className="w-full max-w-6xl space-y-8">
        <header className="flex justify-between items-center">
          <h1 className="text-3xl font-black italic tracking-tighter text-yellow-500">TRANSLY.PRO</h1>
          <div className="flex gap-4">
            <input type="file" id="up" hidden onChange={handleFileUpload} />
            <label htmlFor="up" className="bg-white text-black px-6 py-2 rounded-full font-black text-xs cursor-pointer uppercase">Upload</label>
            <button onClick={handleVideoExport} disabled={!transcription.length} className="bg-yellow-500 text-black px-6 py-2 rounded-full font-black text-xs uppercase disabled:opacity-30">Export</button>
          </div>
        </header>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="relative aspect-video bg-black rounded-3xl overflow-hidden border-4 border-zinc-900">
              {videoSrc && <video ref={videoRef} src={videoSrc} className="w-full h-full" controls crossOrigin="anonymous" />}
              {videoSrc && transcription.length > 0 && (
                <SubtitleEngine currentTime={currentTime} transcription={transcription} settings={settings} />
              )}
              {loading && <div className="absolute inset-0 bg-black/80 flex items-center justify-center font-black text-yellow-500 animate-pulse">PROCESSING...</div>}
            </div>

            <div className="bg-zinc-900/50 p-6 rounded-3xl flex gap-4 overflow-x-auto">
               <button onClick={() => handleProcess()} className="bg-zinc-800 px-6 py-3 rounded-2xl text-[10px] font-black uppercase whitespace-nowrap">Transcribe</button>
               <select value={targetLang} onChange={e => setTargetLang(e.target.value)} className="bg-zinc-800 text-white px-4 py-3 rounded-2xl text-[10px] font-black uppercase">
                 {LANGUAGES.map(l => <option key={l.code}>{l.name}</option>)}
               </select>
               <button onClick={() => handleProcess(targetLang)} className="bg-yellow-500 text-black px-6 py-3 rounded-2xl text-[10px] font-black uppercase whitespace-nowrap">Translate</button>
            </div>
          </div>

          <div className="bg-zinc-900 p-8 rounded-[2.5rem] space-y-8 h-fit">
            <h2 className="font-black uppercase tracking-widest text-xs text-zinc-500">Studio Settings</h2>
            
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase text-zinc-600 block">Font Size ({settings.fontSize}px)</label>
              <input type="range" min="50" max="400" value={settings.fontSize} onChange={e => setSettings({...settings, fontSize: parseInt(e.target.value)})} className="w-full" />
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase text-zinc-600 block">Position ({settings.verticalOffset}%)</label>
              <input type="range" min="10" max="90" value={settings.verticalOffset} onChange={e => setSettings({...settings, verticalOffset: parseInt(e.target.value)})} className="w-full" />
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase text-zinc-600 block">Sync Delay ({settings.delayOffset}s)</label>
              <input type="range" min="-1" max="1" step="0.01" value={settings.delayOffset} onChange={e => setSettings({...settings, delayOffset: parseFloat(e.target.value)})} className="w-full" />
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase text-zinc-600 block">Text Color</label>
              <input type="color" value={settings.color} onChange={e => setSettings({...settings, color: e.target.value})} className="w-full h-12 rounded-xl bg-transparent border-none cursor-pointer" />
            </div>
          </div>
        </div>

        {error && <div className="p-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl text-xs font-black uppercase">{error}</div>}
      </div>
    </div>
  );
};

export default App;
    