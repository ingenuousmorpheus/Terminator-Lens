export interface AnalysisData {
  AGE: string;
  WEIGHT: string;
  HEIGHT: string;
  RACE: string;
  MOOD: string;
  HAIR_COLOR: string;
  HAIRSTYLE: string;
  SHIRT_COLOR: string;
  GENDER: string;
  BUILD: string;
  SHOE_SIZE: string;
  FACE_MATCH: string;
  CLOTHING_STYLE: string;
  DISTINGUISHING_FEATURES: string;
}

// coco-ssd specific type
export interface DetectedObject {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

// Tracked person with persistent ID for multi-person scanning
export interface TrackedPerson {
  id: number;
  bbox: [number, number, number, number];
  score: number;
  analysisData: AnalysisData | null;
  analysisState: 'IDLE' | 'ANALYZING' | 'DISPLAYING';
  displayTimer: ReturnType<typeof setTimeout> | null;
  lastSeen: number;
  color: string;
}

// Device mode for Meta glasses vs Android phone
export type DeviceMode = 'phone' | 'glasses';

// Camera facing direction
export type CameraFacing = 'user' | 'environment';
