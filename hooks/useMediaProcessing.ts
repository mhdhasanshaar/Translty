import React, { useState } from 'react';
import { processMedia } from '../services/geminiService';
import { WordTiming, TranscriptionResponse } from '../types';

interface MediaData {
  base64: string;
  type: string;
  file?: File;
}

// --- Audio Extraction & Optimization Utilities ---

const audioBufferToWav = (buffer: AudioBuffer): Blob => {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const outBuffer = new ArrayBuffer(length);
  const view = new DataView(outBuffer);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  // Write WAVE Header
  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2); // block-align
  setUint16(16); // 16-bit (hardcoded)

  setUint32(0x61746164); // "data" - chunk
  setUint32(length - pos - 4); // chunk length

  // Interleave channels
  for (i = 0; i < buffer.numberOfChannels; i++)
    channels.push(buffer.getChannelData(i));

  while (pos < buffer.length) {
    for (i = 0; i < numOfChan; i++) {
      // Clamp and scale to 16-bit
      sample = Math.max(-1, Math.min(1, channels[i][pos])); 
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0; 
      view.setInt16(44 + offset, sample, true); 
      offset += 2;
    }
    pos++;
  }

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }
  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }

  return new Blob([outBuffer], { type: "audio/wav" });
};

const extractAudio = async (file: File): Promise<{ base64: string; mimeType: string }> => {
  console.log("Starting Optimized Audio Extraction...");
  
  // 1. Decode the original audio
  const arrayBuffer = await file.arrayBuffer();
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const originalBuffer = await audioContext.decodeAudioData(arrayBuffer);
  
  // 2. Downsample to 16kHz Mono (Standard for Speech AI, reduces size by ~80%)
  const targetSampleRate = 16000;
  const targetChannels = 1;
  const offlineCtx = new OfflineAudioContext(
    targetChannels,
    originalBuffer.duration * targetSampleRate,
    targetSampleRate
  );

  const source = offlineCtx.createBufferSource();
  source.buffer = originalBuffer;
  source.connect(offlineCtx.destination);
  source.start();

  console.log(`Resampling from ${originalBuffer.sampleRate}Hz to ${targetSampleRate}Hz...`);
  const resampledBuffer = await offlineCtx.startRendering();

  // 3. Convert to WAV
  const wavBlob = audioBufferToWav(resampledBuffer);
  console.log(`Optimized Audio Size: ${(wavBlob.size / 1024 / 1024).toFixed(2)} MB`);
  
  // 4. Convert Blob to Base64
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve({ base64, mimeType: 'audio/wav' });
    };
    reader.onerror = reject;
    reader.readAsDataURL(wavBlob);
  });
};

// --- Hook Implementation ---

export const useMediaProcessing = () => {
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [mediaData, setMediaData] = useState<MediaData | null>(null);
  const [transcription, setTranscription] = useState<WordTiming[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Default to Gemini 2.0 Flash (Exp) as it has higher quotas and better speed than 3-pro
  const [selectedModel, setSelectedModel] = useState<'gemini-2.0-flash-exp' | 'gemini-1.5-pro'>('gemini-2.0-flash-exp');
  const [targetLang, setTargetLang] = useState('English');

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Revoke old URL to avoid memory leaks
    if (videoSrc) URL.revokeObjectURL(videoSrc);
    
    setVideoSrc(URL.createObjectURL(file));
    const reader = new FileReader();
    reader.onload = () => {
      setMediaData({ 
        base64: (reader.result as string).split(',')[1], 
        type: file.type, 
        file 
      });
      setError(null);
    };
    reader.readAsDataURL(file);
    // Reset transcription on new file load
    setTranscription([]);
  };

  const processTranscription = async (shouldTranslate: boolean = false) => {
    if (!mediaData) {
      setError("Please import a video first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const language = shouldTranslate ? targetLang : undefined;
      
      // OPTIMIZATION: Extract & Downsample Audio
      let dataToProcess = { base64: mediaData.base64, mimeType: mediaData.type };

      if (mediaData.file && mediaData.type.startsWith('video/')) {
        try {
          const audioData = await extractAudio(mediaData.file);
          dataToProcess = audioData;
        } catch (e) {
          console.warn("Audio extraction failed, falling back to full video upload:", e);
        }
      }

      const result = await processMedia(dataToProcess.base64, dataToProcess.mimeType, language, selectedModel);
      setTranscription(result.transcription);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "AI Processing Error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return {
    videoSrc,
    setVideoSrc,
    mediaData,
    transcription,
    setTranscription,
    loading,
    error,
    selectedModel,
    setSelectedModel,
    targetLang,
    setTargetLang,
    handleFileUpload,
    processTranscription
  };
};