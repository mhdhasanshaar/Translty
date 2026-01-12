
import React, { useRef, useEffect } from 'react';
import { WordTiming } from '../../types';
import { Clock, Edit3, Trash2 } from 'lucide-react';

interface FrameEditorProps {
  transcription: WordTiming[];
  activeWordIndex: number;
  onWordUpdate: (index: number, newWord: string) => void;
  onSeek: (time: number) => void;
  onClear: () => void;
}

const FrameEditor: React.FC<FrameEditorProps> = ({ 
  transcription, activeWordIndex, onWordUpdate, onSeek, onClear 
}) => {
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  }, [activeWordIndex]);

  if (transcription.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-zinc-600 p-8 text-center border-2 border-dashed border-zinc-800 rounded-3xl bg-zinc-900/30">
        <Edit3 className="w-12 h-12 mb-4 opacity-20" />
        <p className="text-xs font-black uppercase tracking-widest opacity-50">No Script Data</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-zinc-900/50 border border-zinc-800 rounded-[2rem] overflow-hidden backdrop-blur-md">
      <div className="flex items-center justify-between p-6 border-b border-zinc-800/50">
        <div className="flex items-center gap-3">
           <div className="w-2 h-6 bg-blue-500 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.5)]"></div>
           <h3 className="text-sm font-black text-white uppercase tracking-widest">Script Editor</h3>
        </div>
        <span className="text-[10px] font-mono text-zinc-500 bg-zinc-800/50 px-3 py-1 rounded-full border border-zinc-700/50">
          {transcription.length} FRAMES
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-zinc-700">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {transcription.map((item, idx) => {
            const isActive = idx === activeWordIndex;
            return (
              <div 
                key={`${idx}-${item.start}`} 
                ref={isActive ? activeRef : null}
                className={`group relative flex flex-col p-3 rounded-2xl border transition-all duration-300 ${
                  isActive 
                    ? 'bg-blue-500/10 border-blue-500/50 shadow-[0_0_20px_rgba(59,130,246,0.1)] scale-105 z-10' 
                    : 'bg-zinc-800/40 border-transparent hover:border-zinc-700 hover:bg-zinc-800'
                }`}
              >
                <div className="flex justify-between items-center mb-2">
                  <button 
                    onClick={() => onSeek(item.start)} 
                    className={`flex items-center gap-1 text-[9px] font-mono transition-colors ${isActive ? 'text-blue-400' : 'text-zinc-600 group-hover:text-zinc-400'}`}
                  >
                    <Clock className="w-3 h-3" />
                    {item.start.toFixed(2)}s
                  </button>
                </div>
                <input 
                  type="text" 
                  value={item.word} 
                  onChange={(e) => onWordUpdate(idx, e.target.value)} 
                  className={`bg-transparent border-none text-base font-bold w-full focus:ring-0 focus:outline-none p-0 transition-colors ${
                    isActive ? 'text-blue-100' : 'text-zinc-400 focus:text-white'
                  }`} 
                  dir="auto"
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 border-t border-zinc-800 bg-zinc-900/80 backdrop-blur-sm flex justify-between items-center">
        <p className="text-[9px] text-zinc-600 font-black uppercase tracking-wider">
          Click timestamp to seek
        </p>
        <button 
          onClick={onClear} 
          className="text-[9px] font-black text-red-900/60 hover:text-red-500 uppercase tracking-widest transition-colors flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-red-500/10"
        >
          <Trash2 className="w-3 h-3" />
          Wipe Data
        </button>
      </div>
    </div>
  );
};

export default FrameEditor;
