import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { SYSTEM_INSTRUCTION, USER_PROMPT_TEXT, ANALYSIS_RESPONSE_SCHEMA } from '../constants';
import type { AnalysisData } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

const FALLBACK_DATA: AnalysisData = {
  AGE: "?",
  WEIGHT: "?",
  HEIGHT: "?",
  RACE: "?",
  MOOD: "?",
  GENDER: "?",
  HAIR_COLOR: "?",
  HAIRSTYLE: "?",
  BUILD: "?",
  SHIRT_COLOR: "?",
  CLOTHING_STYLE: "?",
  SHOE_SIZE: "?",
  FACE_MATCH: "?",
  DISTINGUISHING_FEATURES: "?",
};

export const analyzePerson = async (base64Image: string): Promise<AnalysisData> => {
  if (!process.env.API_KEY) {
    console.error("API key not found.");
    return FALLBACK_DATA;
  }

  try {
    const imagePart = {
      inlineData: {
        mimeType: 'image/png',
        data: base64Image,
      },
    };

    const textPart = {
      text: USER_PROMPT_TEXT,
    };

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [imagePart, textPart] },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_RESPONSE_SCHEMA,
        temperature: 0.2,
      }
    });

    const text = response.text.trim();
    if (!text) {
        console.error("Gemini API returned an empty response.");
        return FALLBACK_DATA;
    }

    const parsedJson = JSON.parse(text);
    return {
        AGE: parsedJson.AGE || "?",
        WEIGHT: parsedJson.WEIGHT || "?",
        HEIGHT: parsedJson.HEIGHT || "?",
        RACE: parsedJson.RACE || "?",
        MOOD: parsedJson.MOOD || "?",
        GENDER: parsedJson.GENDER || "?",
        HAIR_COLOR: parsedJson.HAIR_COLOR || "?",
        HAIRSTYLE: parsedJson.HAIRSTYLE || "?",
        BUILD: parsedJson.BUILD || "?",
        SHIRT_COLOR: parsedJson.SHIRT_COLOR || "?",
        CLOTHING_STYLE: parsedJson.CLOTHING_STYLE || "?",
        SHOE_SIZE: parsedJson.SHOE_SIZE || "?",
        FACE_MATCH: parsedJson.FACE_MATCH || "?",
        DISTINGUISHING_FEATURES: parsedJson.DISTINGUISHING_FEATURES || "?",
    };

  } catch (error) {
    console.error("Error analyzing person with Gemini API:", error);
    return FALLBACK_DATA;
  }
};
