
import { GoogleGenAI, Type } from "@google/genai";
import { TranscriptionResponse } from "../types";

export const processMedia = async (
  base64Data: string,
  mimeType: string,
  targetLanguage?: string,
  modelName: string = 'gemini-3-pro-preview'
): Promise<TranscriptionResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const isTranslation = !!targetLanguage;
  
  const prompt = isTranslation 
    ? `TASK: High-Fidelity Video Translation & Timestamping.
       TARGET LANGUAGE: ${targetLanguage}
       
       CRITICAL INSTRUCTIONS:
       1. Translate the spoken audio into ${targetLanguage}.
       2. Provide a word-for-word transcription with ABSOLUTE timing precision.
       3. Every single word MUST have 'start' and 'end' timestamps in seconds (decimal format, e.g., 1.234).
       4. Synchronize the translated word timing exactly with the original audio source.
       5. Response MUST be a clean JSON object.`
    : `TASK: Ultra-High-Precision NATIVE Transcription.
       
       STRICT INSTRUCTIONS:
       1. DETECT the primary language spoken in the video.
       2. TRANSCRIBE the audio STRICTLY in its ORIGINAL language (e.g., if the audio is Arabic, the text MUST be Arabic).
       3. DO NOT TRANSLATE TO ENGLISH unless the original audio is English.
       4. Provide word-level timestamps ('start' and 'end' in seconds) for EVERY word.
       5. Ensure millisecond-level precision (e.g., 0.452).
       6. If words are slurred, identify them using context but maintain native characters.
       7. Response MUST be a clean JSON object following the schema.`;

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
  } catch (error) {
    console.error("Gemini Media Processing Error:", error);
    throw error;
  }
};
