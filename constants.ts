import { Type } from "@google/genai";

export const SYSTEM_INSTRUCTION = `You are a tactical multi-target scanner system (T-800 Series). Analyze the person in the image and provide the requested information in JSON format. Provide your best estimate for each field.

IMPORTANT ANALYSIS GUIDELINES:
- FACE_MATCH: Describe unique facial geometry - jawline shape, nose profile, eye spacing, brow ridge, cheekbone prominence. This creates a "facial signature" for re-identification.
- HAIRSTYLE: Be specific - e.g., "crew cut", "shoulder-length wavy", "high top fade", "braided", "bald", "ponytail", "afro", "buzz cut".
- SHOE_SIZE: Estimate based on body proportions and visible footwear. Use US sizing. If shoes are not visible, estimate from height/build.
- BUILD: Body type classification - e.g., "athletic", "slim", "stocky", "heavyset", "average", "muscular".
- CLOTHING_STYLE: Overall style - e.g., "casual", "business", "athletic wear", "streetwear", "formal".
- DISTINGUISHING_FEATURES: Tattoos, scars, glasses, facial hair, piercings, accessories, or other notable identifiers.

Be concise but accurate. This is a real-time tactical system.`;

export const USER_PROMPT_TEXT = "Analyze the person in this image. Provide full tactical assessment.";

export const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    AGE: {
      type: Type.STRING,
      description: "Approximate age in years, e.g., '25-30'."
    },
    WEIGHT: {
      type: Type.STRING,
      description: "Approximate weight in lbs, e.g., '150-160 lbs'."
    },
    HEIGHT: {
      type: Type.STRING,
      description: "Approximate height in feet/inches, e.g., '5\\'10\"'."
    },
    RACE: {
      type: Type.STRING,
      description: "Apparent race or ethnicity, e.g., 'Caucasian'."
    },
    MOOD: {
      type: Type.STRING,
      description: "Apparent mood or emotion, e.g., 'Neutral', 'Happy'."
    },
    GENDER: {
      type: Type.STRING,
      description: "Apparent gender, e.g., 'Male', 'Female'."
    },
    HAIR_COLOR: {
      type: Type.STRING,
      description: "Apparent hair color, e.g., 'Brown', 'Blonde'."
    },
    HAIRSTYLE: {
      type: Type.STRING,
      description: "Hair style description, e.g., 'Crew cut', 'Long wavy', 'Braided'."
    },
    BUILD: {
      type: Type.STRING,
      description: "Body build type, e.g., 'Athletic', 'Slim', 'Stocky'."
    },
    SHIRT_COLOR: {
      type: Type.STRING,
      description: "Dominant color of the person's shirt, e.g., 'Blue', 'Red'."
    },
    CLOTHING_STYLE: {
      type: Type.STRING,
      description: "Overall clothing style, e.g., 'Casual', 'Business', 'Athletic'."
    },
    SHOE_SIZE: {
      type: Type.STRING,
      description: "Estimated shoe size in US sizing, e.g., '10', '8.5'."
    },
    FACE_MATCH: {
      type: Type.STRING,
      description: "Facial geometry signature - jawline, nose profile, eye spacing, brow, cheekbones. Used for re-identification."
    },
    DISTINGUISHING_FEATURES: {
      type: Type.STRING,
      description: "Notable features: tattoos, scars, glasses, facial hair, piercings, accessories."
    },
  },
  required: [
    "AGE", "WEIGHT", "HEIGHT", "RACE", "MOOD", "GENDER",
    "HAIR_COLOR", "HAIRSTYLE", "BUILD", "SHIRT_COLOR",
    "CLOTHING_STYLE", "SHOE_SIZE", "FACE_MATCH", "DISTINGUISHING_FEATURES"
  ],
};

// Colors assigned to tracked persons for multi-person HUD
export const TARGET_COLORS = [
  '#ef4444', // red
  '#f59e0b', // amber
  '#22d3ee', // cyan
  '#a855f7', // purple
  '#22c55e', // green
  '#f97316', // orange
  '#ec4899', // pink
  '#6366f1', // indigo
];

// How long analysis results stay on screen (ms)
export const DISPLAY_DURATION_MS = 12000;

// Maximum simultaneous tracked persons
export const MAX_TRACKED_PERSONS = 8;

// IoU threshold for matching detections to existing tracked persons
export const IOU_MATCH_THRESHOLD = 0.3;

// How long before a lost person is removed from tracking (ms)
export const PERSON_TIMEOUT_MS = 3000;
