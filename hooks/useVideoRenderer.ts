import React, { useState, useRef } from 'react';
import { WordTiming, OverlaySettings } from '../types';

export const useVideoRenderer = (
  videoRef: React.RefObject<HTMLVideoElement | null>,
  transcription: WordTiming[],
  settings: OverlaySettings
) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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

  const handleVideoExport = async () => {
    if (!videoRef.current || transcription.length === 0) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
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
      a.download = `simah_captain_master.mp4`;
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
        
        const responsiveFontSize = (settings.fontSize / 720) * canvas.height;
        
        // Use Cairo font for Arabic support
        ctx.font = `900 ${responsiveFontSize}px "Cairo", "Inter", "system-ui", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const yPos = (settings.verticalOffset / 100) * canvas.height;
        const xPos = canvas.width / 2;
        
        ctx.shadowColor = settings.glowColor || '#000000';
        ctx.shadowBlur = (settings.glowIntensity / 200) * responsiveFontSize;
        
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = responsiveFontSize * 0.12;
        ctx.lineJoin = 'round';
        ctx.strokeText(sub.text.toUpperCase(), xPos, yPos);

        ctx.fillStyle = settings.color;
        ctx.fillText(sub.text.toUpperCase(), xPos, yPos);
        
        ctx.restore();
      }

      requestAnimationFrame(renderLoop);
    };

    renderLoop();
  };

  return { isExporting, exportProgress, handleVideoExport, canvasRef };
};