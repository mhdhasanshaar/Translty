import { GoogleGenAI, Type } from "@google/genai";
import { TranscriptionResponse } from "../types";

export const processMedia = async (
  base64Data: string,
  mimeType: string,
  targetLanguage?: string,
  modelName: string = 'gemini-1.5-flash'
): Promise<TranscriptionResponse> => {
  // Directly use the provided API key
  const apiKey = "AIzaSyD6LUK1Pavc-67vP1IskdYUSTDsN0Po6zo";
  
  const ai = new GoogleGenAI({ apiKey });

  const isTranslation = !!targetLanguage;
  
  const prompt = isTranslation 
  ? `ACT AS: A Professional Motion Graphics Subtitle Specialist.
     TASK: High-Fidelity Video Translation & Micro-Timing.
     TARGET LANGUAGE: ${targetLanguage}
     
     STRICT PROTOCOL:
     1. AUDIO ANALYSIS: Transcribe the audio first, then translate it into ${targetLanguage}.
     2. WORD-LEVEL PRECISION: Assign 'start' and 'end' timestamps to EVERY SINGLE WORD.
     3. SYNC: The translated word's timing must reflect exactly when the corresponding meaning is spoken in the original audio.
     4. FORMAT: Timestamps must be in seconds (e.g., 1.450).
     5. RTL HANDLING: Ensure Arabic characters are preserved correctly in the JSON string.
     6. OUTPUT: Return ONLY a valid JSON object. No conversational text.`
  : `ACT AS: An Expert Audio-to-Text Synchronization Engine.
     TASK: Ultra-High-Precision NATIVE Transcription.
     
     STRICT PROTOCOL:
     1. NATIVE ONLY: Detect the language and transcribe it EXACTLY as spoken. Do not translate.
     2. KARAOKE TIMING: Provide millisecond-level precision (e.g., 0.125) for every word. 
     3. ZERO GAP: Ensure there are no large logical gaps between words unless there is actual silence.
     4. ARABIC DIACRITICS: If the audio is Arabic, focus on clear word boundaries.
     5. OUTPUT: Return ONLY a valid JSON object according to the schema.`;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcription: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  start: { type: Type.NUMBER },
                  end: { type: Type.NUMBER },
                },
                required: ["word", "start", "end"],
              },
            },
          },
          required: ["transcription"],
        },
      },
    });

    const jsonStr = response.text;
    if (!jsonStr) throw new Error("No response from AI");
    
    return JSON.parse(jsonStr) as TranscriptionResponse;
  } catch (error: any) {
    console.error("Gemini Media Processing Error:", error);
    
    // Better Error Message for 429
    if (error.message?.includes("429") || error.message?.includes("RESOURCE_EXHAUSTED")) {
      throw new Error(`Daily Quota Exceeded for ${modelName}. \n\nTip: Switch to 'Flash 1.5' (Stable) or wait a few minutes.`);
    }

    // Handle 404 Model Not Found
    if (error.message?.includes("404") || error.message?.includes("NOT_FOUND")) {
      throw new Error(`Model ${modelName} not found. Please try switching to a different model.`);
    }

    throw error;
  }
};