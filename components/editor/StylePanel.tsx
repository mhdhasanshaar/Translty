
import React from 'react';
import { OverlaySettings } from '../../types';
import { Palette, Type, MoveVertical, Sparkles, BoxSelect } from 'lucide-react';

interface StylePanelProps {
  settings: OverlaySettings;
  updateSetting: (key: keyof OverlaySettings, value: any) => void;
}

const StylePanel: React.FC<StylePanelProps> = ({ settings, updateSetting }) => {
  return (
    <div className="space-y-6 p-2 animate-in slide-in-from-bottom-4 duration-500">
      {/* Colors */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-zinc-800/50 p-4 rounded-2xl border border-zinc-700/50 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <Palette className="w-4 h-4 text-yellow-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Text Color</span>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1 h-10 overflow-hidden rounded-xl cursor-pointer ring-1 ring-zinc-700">
              <input 
                type="color" 
                value={settings.color} 
                onChange={(e) => updateSetting('color', e.target.value)} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
              />
              <div className="w-full h-full" style={{ backgroundColor: settings.color }} />
            </div>
            <input 
              type="text" 
              value={settings.color} 
              onChange={(e) => updateSetting('color', e.target.value)}
              className="w-20 bg-zinc-900 border border-zinc-700 rounded-xl text-[10px] text-center font-mono uppercase text-zinc-300 focus:outline-none focus:border-yellow-500" 
            />
          </div>
        </div>

        <div className="bg-zinc-800/50 p-4 rounded-2xl border border-zinc-700/50 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-purple-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Glow Color</span>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1 h-10 overflow-hidden rounded-xl cursor-pointer ring-1 ring-zinc-700">
              <input 
                type="color" 
                value={settings.glowColor.startsWith('#') ? settings.glowColor : '#000000'} 
                onChange={(e) => updateSetting('glowColor', e.target.value)} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
              />
              <div className="w-full h-full" style={{ backgroundColor: settings.glowColor }} />
            </div>
             <div className="flex items-center justify-center w-20 text-[10px] font-mono text-zinc-500">
                GLOW
             </div>
          </div>
        </div>
      </div>

      {/* Typography Controls */}
      <div className="bg-zinc-800/30 p-6 rounded-[2rem] border border-zinc-800 space-y-6">
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Type className="w-4 h-4 text-zinc-500" />
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Size Scale</label>
            </div>
            <span className="text-[10px] font-mono text-yellow-500 bg-yellow-500/10 px-2 py-0.5 rounded">{settings.fontSize}px</span>
          </div>
          <input 
            type="range" min="20" max="400" step="5" 
            value={settings.fontSize} 
            onChange={(e) => updateSetting('fontSize', parseInt(e.target.value))} 
            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-yellow-500 hover:accent-yellow-400" 
          />
        </div>

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <MoveVertical className="w-4 h-4 text-zinc-500" />
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Vertical Position</label>
            </div>
            <span className="text-[10px] font-mono text-blue-500 bg-blue-500/10 px-2 py-0.5 rounded">{settings.verticalOffset}%</span>
          </div>
          <input 
            type="range" min="0" max="100" step="1" 
            value={settings.verticalOffset} 
            onChange={(e) => updateSetting('verticalOffset', parseInt(e.target.value))} 
            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400" 
          />
        </div>
        
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <BoxSelect className="w-4 h-4 text-zinc-500" />
              <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Kerning</label>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">{settings.letterSpacing}px</span>
          </div>
          <input 
            type="range" min="-10" max="50" step="1" 
            value={settings.letterSpacing} 
            onChange={(e) => updateSetting('letterSpacing', parseInt(e.target.value))} 
            className="w-full h-1.5 bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-zinc-500 hover:accent-zinc-300" 
          />
        </div>
      </div>
    </div>
  );
};

export default StylePanel;
