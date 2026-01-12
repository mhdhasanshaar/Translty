
import React, { forwardRef, useEffect, useState } from 'react';
import SubtitleEngine from '../KaraokeOverlay';
import { WordTiming, OverlaySettings } from '../../types';
import { Play, Pause, AlertCircle } from 'lucide-react';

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

  // Sync isPlaying state with video events if needed, but for now we rely on the parent or native controls
  // This component focuses on layout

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
            controls 
          />
          {!loading && transcription.length > 0 && (
            <SubtitleEngine 
              currentTime={currentTime} 
              transcription={transcription} 
              settings={settings} 
            />
          )}
          
          {loading && (
             <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-6 backdrop-blur-sm z-20">
                <div className="relative">
                  <div className="w-20 h-20 border-8 border-zinc-800 rounded-full"></div>
                  <div className="absolute inset-0 w-20 h-20 border-8 border-t-yellow-500 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
                </div>
                <div className="text-sm font-black text-white uppercase tracking-[0.3em] animate-pulse">Processing Neural Frames...</div>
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
        <div className="absolute inset-0 bg-red-900/90 flex flex-col items-center justify-center p-8 z-30 text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
          <p className="text-red-200 font-bold mb-2">Processing Error</p>
          <p className="text-red-300 text-sm max-w-md">{error}</p>
        </div>
      )}
    </div>
  );
});

VideoPreview.displayName = "VideoPreview";

export default VideoPreview;
