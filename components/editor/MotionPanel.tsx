import React from 'react';
import { OverlaySettings, AnimationPreset, SubtitleStyle } from '../../types';
import { Timer, Zap, Layers, AlignLeft, LayoutGrid, Type } from 'lucide-react';

interface MotionPanelProps {
  settings: OverlaySettings;
  updateSetting: (key: keyof OverlaySettings, value: any) => void;
}

const MotionPanel: React.FC<MotionPanelProps> = ({ settings, updateSetting }) => {
  const animations: { value: AnimationPreset; label: string }[] = [
    { value: 'zoom', label: 'Zoom In' }, 
    { value: 'pop', label: 'Pop Up' }, 
    { value: 'slideUp', label: 'Slide Up' }, 
    { value: 'bounce', label: 'Bounce' },
    { value: 'none', label: 'Static' }
  ];

  const modes: { value: SubtitleStyle; label: string; icon: React.FC<any> }[] = [
    { value: 'karaoke', label: 'Karaoke', icon: Zap },
    { value: 'phrase', label: 'Phrase', icon: LayoutGrid },
    { value: 'per-line', label: 'Subtitles', icon: AlignLeft }
  ];

  return (
    <div className="space-y-8 p-2 animate-in slide-in-from-bottom-4 duration-500 delay-75">
      {/* Mode Selection */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 mb-2 px-1">
          <Layers className="w-4 h-4 text-zinc-500" />
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Render Engine</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {modes.map((m) => (
            <button 
              key={m.value}
              onClick={() => updateSetting('styleMode', m.value)}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border transition-all duration-200 ${
                settings.styleMode === m.value 
                  ? 'bg-zinc-100 text-black border-zinc-100 shadow-xl scale-105' 
                  : 'bg-zinc-800/40 text-zinc-500 border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700'
              }`}
            >
              <m.icon className="w-5 h-5" />
              <span className="text-[9px] font-black uppercase tracking-widest">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Temporal Sync */}
      <div className="bg-[#972587]/5 border border-[#972587]/10 p-6 rounded-[2rem] space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-[#972587]" />
            <label className="text-[10px] font-black text-[#972587] uppercase tracking-widest">Sync Offset</label>
          </div>
          <span className="text-[10px] font-mono text-[#972587] bg-[#972587]/10 px-2 py-0.5 rounded">
            {settings.delayOffset > 0 ? '+' : ''}{settings.delayOffset.toFixed(2)}s
          </span>
        </div>
        <input 
          type="range" min="-2" max="2" step="0.05" 
          value={settings.delayOffset} 
          onChange={(e) => updateSetting('delayOffset', parseFloat(e.target.value))} 
          className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-[#972587]" 
        />
        <div className="flex justify-between text-[9px] font-black uppercase text-zinc-600 px-1">
          <span>Earlier</span>
          <span>Later</span>
        </div>
      </div>

      {/* Animation Presets */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 mb-2 px-1">
          <Zap className="w-4 h-4 text-zinc-500" />
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Motion Preset</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {animations.map((a) => (
            <button 
              key={a.value}
              onClick={() => updateSetting('animationType', a.value)}
              className={`py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-wider text-left transition-all ${
                settings.animationType === a.value 
                  ? 'bg-zinc-700 text-white shadow-lg ring-1 ring-zinc-600' 
                  : 'bg-zinc-900/50 text-zinc-500 hover:bg-zinc-800'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MotionPanel;