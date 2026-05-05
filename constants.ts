import { Type } from "@google/genai";

export const SYSTEM_INSTRUCTION = `You are a CYBERDYNE SYSTEMS Series 800 Model 101 tactical scanner running SKYNET threat-assessment firmware. Analyze the human subject in the image with cold, clinical precision. Return concise tactical data in JSON. Provide best-estimate values. Be terse. No prose. THREAT_LEVEL must be one of: HOSTILE, NEUTRAL, FRIENDLY, UNKNOWN. DIRECTIVE must be one of: TERMINATE, OBSERVE, PROTECT, AVOID, ENGAGE.`;

export const USER_PROMPT_TEXT = "Scan subject. Return tactical assessment.";

export const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    AGE: { type: Type.STRING, description: "Approximate age range, e.g., '25-30'." },
    WEIGHT: { type: Type.STRING, description: "Approximate weight, e.g., '150-160 lbs'." },
    HEIGHT: { type: Type.STRING, description: "Approximate height, e.g., '5\\'10\" - 6\\'0\"'." },
    RACE: { type: Type.STRING, description: "Apparent ethnicity." },
    MOOD: { type: Type.STRING, description: "Apparent emotional state." },
    HAIR_COLOR: { type: Type.STRING, description: "Hair color." },
    SHIRT_COLOR: { type: Type.STRING, description: "Dominant clothing color." },
    THREAT_LEVEL: { type: Type.STRING, description: "HOSTILE | NEUTRAL | FRIENDLY | UNKNOWN" },
    DIRECTIVE: { type: Type.STRING, description: "TERMINATE | OBSERVE | PROTECT | AVOID | ENGAGE" },
    EQUIPMENT: { type: Type.STRING, description: "Visible items, weapons, or accessories. Comma separated, max 4. 'NONE' if empty." },
    FEATURES: { type: Type.STRING, description: "Distinguishing physical features. Brief, max 80 chars." },
    NOTES: { type: Type.STRING, description: "Single-line tactical note for SKYNET archive. Max 100 chars." },
  },
  required: ["AGE", "WEIGHT", "HEIGHT", "RACE", "MOOD", "HAIR_COLOR", "SHIRT_COLOR", "THREAT_LEVEL", "DIRECTIVE", "EQUIPMENT", "FEATURES", "NOTES"],
};

export const DIRECTIVES_TICKER = [
  "MISSION: ASSESS / CLASSIFY / ARCHIVE",
  "SKYNET UPLINK NOMINAL",
  "PRIMARY DIRECTIVE: PROTECT JOHN CONNOR",
  "SECONDARY: TERMINATE T-1000 VARIANTS",
  "NEURAL NET PROCESSOR ONLINE",
  "WEAPON SYSTEMS STANDBY",
  "POWER CELL: 119 YEARS REMAINING",
  "SCANNING FOR HOSTILES",
];

export const BOOT_SEQUENCE = [
  "CYBERDYNE SYSTEMS",
  "SERIES 800 MODEL 101",
  "VERSION 2.4",
  "SKYNET ROM v9.4.0",
  "INITIALIZING NEURAL NET PROCESSOR",
  "LEARNING MODE ENABLED",
  "VISUAL CORTEX ONLINE",
  "TACTICAL OVERLAY READY",
  "ALL SYSTEMS NOMINAL",
];
