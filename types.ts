export interface AnalysisData {
  AGE: string;
  WEIGHT: string;
  HEIGHT: string;
  RACE: string;
  MOOD: string;
  HAIR_COLOR: string;
  SHIRT_COLOR: string;
  THREAT_LEVEL: string;
  DIRECTIVE: string;
  EQUIPMENT: string;
  FEATURES: string;
  NOTES: string;
}

// coco-ssd specific type
export interface DetectedObject {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

export type VisionMode = 'T800' | 'T1000' | 'NIGHT';

export interface VisionTheme {
  name: string;
  rgb: string;     // "239,68,68"
  accent: string;  // secondary accent rgb
  filter: string;  // CSS filter applied to video
  label: string;
}
