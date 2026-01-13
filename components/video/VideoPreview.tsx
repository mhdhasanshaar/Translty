
import React, { forwardRef, useEffect, useState, useRef } from 'react';
import SubtitleEngine from '../KaraokeOverlay';
import { WordTiming, OverlaySettings } from '../../types';
import { Play, AlertCircle, Timer, Hourglass } from 'lucide-react';

interface VideoPreviewProps {
  videoSrc: string | null;
  transcription: WordTiming[];
  settings: OverlaySettings;
  currentTime: number;
  onTimeUpdate: (time: number) => void;
  loading: boolean;
  onLoadedMetadata?: () => void;
  error?: string | null;
}

const VideoPreview = forwardRef<HTMLVideoElement, VideoPreviewProps>(({ 
  videoSrc, transcription, settings, currentTime, onTimeUpdate, loading, onLoadedMetadata, error
}, ref) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progressStats, setProgressStats] = useState({ elapsed: 0, estimated: 0 });
  
  // Reset stats when loading starts/stops
  useEffect(() => {
    let interval: number;
    
    if (loading) {
      const startTime = Date.now();
      
      // Attempt to get video duration to calculate estimated processing time
      // Gemini 2.0 Flash is roughly 10-15% of realtime + network overhead
      let videoDuration = 60; // Default fallback
      if (ref && 'current' in ref && ref.current && ref.current.duration) {
        videoDuration = ref.current.duration;
      }
      
      // Algorithm: 3s overhead + 15% of video length
      const estimatedTotal = 3 + (videoDuration * 0.15); 
      
      setProgressStats({ elapsed: 0, estimated: estimatedTotal });

      interval = window.setInterval(() => {
        const now = Date.now();
        const elapsed = (now - startTime) / 1000;
        setProgressStats({ elapsed, estimated: estimatedTotal });
      }, 100);
    } else {
      setProgressStats({ elapsed: 0, estimated: 0 });
    }

    return () => clearInterval(interval);
  }, [loading, ref]);

  const formatTime = (seconds: number) => {
    if (seconds < 0) seconds = 0;
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Calculate percentage nicely
  const percent = Math.min((progressStats.elapsed / (progressStats.estimated || 1)) * 100, 98);
  const remaining = Math.max(0, progressStats.estimated - progressStats.elapsed);

  return (
    <div className="relative w-full aspect-video bg-black rounded-[2rem] overflow-hidden shadow-2xl border-4 border-zinc-900 group">
      {videoSrc ? (
        <>
          <video 
            ref={ref} 
            src={videoSrc} 
            className="w-full h-full object-contain" 
            onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
            onLoadedMetadata={onLoadedMetadata}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            crossOrigin="anonymous" 
            controls={!loading} // Disable controls while loading
          />
          {!loading && transcription.length > 0 && (
            <SubtitleEngine 
              currentTime={currentTime} 
              transcription={transcription} 
              settings={settings} 
            />
          )}
          
          {loading && (
             <div className="absolute inset-0 bg-zinc-950/90 flex flex-col items-center justify-center p-8 backdrop-blur-md z-20">
                <div className="w-full max-w-md space-y-8">
                  
                  {/* Visual Spinner */}
                  <div className="flex justify-center">
                    <div className="relative">
                      <div className="w-24 h-24 border-8 border-zinc-800 rounded-full"></div>
                      <div 
                        className="absolute inset-0 w-24 h-24 border-8 border-t-yellow-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"
                      ></div>
                    </div>
                  </div>

                  {/* Text Status */}
                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-black text-white uppercase tracking-widest animate-pulse">
                      Processing Footage
                    </h3>
                    <p className="text-xs font-mono text-zinc-500 uppercase tracking-widest">
                      AI Analysis & Transcription in progress
                    </p>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-2">
                    <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-yellow-500 transition-all duration-300 ease-out shadow-[0_0_10px_rgba(234,179,8,0.5)]"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Time Stats */}
                  <div className="flex justify-between items-center text-xs font-bold uppercase tracking-wider">
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Timer className="w-4 h-4 text-zinc-500" />
                      <span>Elapsed: <span className="text-white font-mono">{formatTime(progressStats.elapsed)}</span></span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Hourglass className="w-4 h-4 text-zinc-500" />
                      <span>Est. Remaining: <span className="text-white font-mono">{progressStats.elapsed > progressStats.estimated ? 'Finalizing...' : formatTime(remaining)}</span></span>
                    </div>
                  </div>

                </div>
             </div>
          )}
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-800 gap-4 bg-zinc-900/50">
           <div className="w-20 h-20 rounded-full border-4 border-dashed border-zinc-800 flex items-center justify-center">
             <Play className="w-8 h-8 opacity-20" fill="currentColor" />
           </div>
           <p className="uppercase font-black tracking-[0.5em] text-[10px] opacity-40">Ready for Import</p>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 bg-red-900/90 flex flex-col items-center justify-center p-8 z-30 text-center backdrop-blur-sm">
          <div className="bg-red-950 p-4 rounded-full mb-4 ring-4 ring-red-900/50">
             <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <p className="text-white font-black uppercase tracking-widest mb-2">Processing Failed</p>
          <p className="text-red-300 text-xs font-mono max-w-md bg-black/20 p-4 rounded-xl">{error}</p>
        </div>
      )}
    </div>
  );
});

VideoPreview.displayName = "VideoPreview";

export default VideoPreview;
