import React, { useState } from 'react';
import { processMedia } from '../services/geminiService';
import { WordTiming, TranscriptionResponse } from '../types';

interface MediaData {
  base64: string;
  type: string;
  file?: File;
}

export const useMediaProcessing = () => {
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [mediaData, setMediaData] = useState<MediaData | null>(null);
  const [transcription, setTranscription] = useState<WordTiming[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<'gemini-3-pro-preview' | 'gemini-3-flash-preview'>('gemini-3-pro-preview');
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
      const result = await processMedia(mediaData.base64, mediaData.type, language, selectedModel);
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