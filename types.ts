
export interface WordTiming {
  word: string;
  start: number; // in seconds
  end: number;   // in seconds
}

export interface TranscriptionResponse {
  transcription: WordTiming[];
}

export type AnimationPreset = 'zoom' | 'slideUp' | 'slideDown' | 'pop' | 'none' | 'bounce';
export type SubtitleStyle = 'karaoke' | 'per-line' | 'phrase';

export interface OverlaySettings {
  color: string;
  fontSize: number;
  verticalOffset: number; // 0 to 100
  glowIntensity: number;
  glowColor: string;
  letterSpacing: number;
  animationType: AnimationPreset;
  delayOffset: number; // -2.0 to 2.0 seconds
  styleMode: SubtitleStyle;
}
