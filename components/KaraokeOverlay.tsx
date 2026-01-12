
import React, { useMemo } from 'react';
import { WordTiming, OverlaySettings } from '../types';

interface SubtitleEngineProps {
  currentTime: number;
  transcription: WordTiming[];
  settings: OverlaySettings;
}

const SubtitleEngine: React.FC<SubtitleEngineProps> = ({ currentTime, transcription, settings }) => {
  const adjustedTime = currentTime + (settings.delayOffset || 0);

  const displayContent = useMemo(() => {
    if (transcription.length === 0) return null;

    if (settings.styleMode === 'karaoke') {
      const current = transcription.find(
        (item) => adjustedTime >= item.start && adjustedTime <= item.end
      );
      if (current) return { text: current.word, key: `${current.word}-${current.start}` };
      
      const lastWord = [...transcription]
        .reverse()
        .find((item) => adjustedTime > item.end);
      return lastWord ? { text: lastWord.word, key: `${lastWord.word}-${lastWord.start}` } : null;
    }

    if (settings.styleMode === 'per-line') {
      // Group words into 3-second chunks or until a gap of 0.8s
      const lines: { text: string; start: number; end: number }[] = [];
      let currentLine: WordTiming[] = [];
      
      transcription.forEach((w, i) => {
        const prev = transcription[i - 1];
        const shouldBreak = prev && (w.start - prev.end > 0.8 || currentLine.length >= 6);
        
        if (shouldBreak) {
          lines.push({
            text: currentLine.map(t => t.word).join(' '),
            start: currentLine[0].start,
            end: currentLine[currentLine.length - 1].end
          });
          currentLine = [w];
        } else {
          currentLine.push(w);
        }
      });
      // Push last
      if (currentLine.length) {
        lines.push({
          text: currentLine.map(t => t.word).join(' '),
          start: currentLine[0].start,
          end: currentLine[currentLine.length - 1].end
        });
      }

      const activeLine = lines.find(l => adjustedTime >= l.start && adjustedTime <= l.end);
      return activeLine ? { text: activeLine.text, key: activeLine.start.toString() } : null;
    }

    if (settings.styleMode === 'phrase') {
      // Natural phrase grouping (shorter chunks)
      const phrases: { text: string; start: number; end: number }[] = [];
      let currentPhrase: WordTiming[] = [];

      transcription.forEach((w, i) => {
        const prev = transcription[i - 1];
        const shouldBreak = prev && (w.start - prev.end > 0.4 || currentPhrase.length >= 3);
        
        if (shouldBreak) {
          phrases.push({
            text: currentPhrase.map(t => t.word).join(' '),
            start: currentPhrase[0].start,
            end: currentPhrase[currentPhrase.length - 1].end
          });
          currentPhrase = [w];
        } else {
          currentPhrase.push(w);
        }
      });
      if (currentPhrase.length) {
        phrases.push({
          text: currentPhrase.map(t => t.word).join(' '),
          start: currentPhrase[0].start,
          end: currentPhrase[currentPhrase.length - 1].end
        });
      }

      const activePhrase = phrases.find(p => adjustedTime >= p.start && adjustedTime <= p.end);
      return activePhrase ? { text: activePhrase.text, key: activePhrase.start.toString() } : null;
    }

    return null;
  }, [adjustedTime, transcription, settings.styleMode]);

  if (!displayContent) return null;

  const dynamicStyles: React.CSSProperties = {
    color: settings.color,
    fontSize: `${settings.styleMode === 'karaoke' ? settings.fontSize : settings.fontSize * 0.6}px`,
    letterSpacing: `${settings.letterSpacing}px`,
    textShadow: `0 0 ${settings.glowIntensity}px ${settings.glowColor}, 0 0 ${settings.glowIntensity * 2}px rgba(0,0,0,0.5)`,
    direction: 'rtl',
  };

  const animClass = `anim-${settings.animationType || 'zoom'}`;

  return (
    <div 
      className="absolute inset-x-0 flex items-center justify-center pointer-events-none p-8 text-center select-none"
      style={{ top: `${settings.verticalOffset}%`, transform: 'translateY(-50%)' }}
    >
      <div className="relative w-full max-w-5xl">
        <div 
          key={displayContent.key}
          className={animClass}
        >
          <span
            className="font-black uppercase leading-tight transition-all duration-300 inline-block"
            style={dynamicStyles}
          >
            {displayContent.text}
          </span>
        </div>
      </div>
    </div>
  );
};

export default SubtitleEngine;
