
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { analyzePerson } from '../services/geminiService';
import type { AnalysisData, DetectedObject, TrackedPerson, CameraFacing } from '../types';
import {
  TARGET_COLORS,
  DISPLAY_DURATION_MS,
  MAX_TRACKED_PERSONS,
  IOU_MATCH_THRESHOLD,
  PERSON_TIMEOUT_MS,
} from '../constants';

declare var cocoSsd: any;
declare var tf: any;

// ─── Utility: IoU for matching detections across frames ─────────────────────
function computeIoU(
  a: [number, number, number, number],
  b: [number, number, number, number]
): number {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const x1 = Math.max(ax, bx);
  const y1 = Math.max(ay, by);
  const x2 = Math.min(ax + aw, bx + bw);
  const y2 = Math.min(ay + ah, by + bh);
  const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = aw * ah + bw * bh - intersection;
  return union > 0 ? intersection / union : 0;
}

// ─── Status overlay ─────────────────────────────────────────────────────────
const StatusText: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-70 z-30 text-center p-4">
    {children}
  </div>
);

// ─── Per-person analysis panel ──────────────────────────────────────────────
const PersonPanel: React.FC<{
  person: TrackedPerson;
  index: number;
  totalPersons: number;
  isCompact: boolean;
}> = ({ person, index, totalPersons, isCompact }) => {
  const data = person.analysisData;
  const isLoading = person.analysisState === 'ANALYZING';
  const color = person.color;

  // Position panels along the right edge, stacked vertically
  const topOffset = 48 + index * (isCompact ? 140 : 220);

  // Split fields into two groups for display
  const primaryFields: (keyof AnalysisData)[] = [
    'AGE', 'GENDER', 'HEIGHT', 'WEIGHT', 'BUILD', 'MOOD',
  ];
  const secondaryFields: (keyof AnalysisData)[] = [
    'HAIR_COLOR', 'HAIRSTYLE', 'RACE', 'SHOE_SIZE', 'CLOTHING_STYLE',
  ];
  const detailFields: (keyof AnalysisData)[] = [
    'FACE_MATCH', 'DISTINGUISHING_FEATURES',
  ];

  return (
    <div
      className="absolute right-2 md:right-8 font-mono text-xs md:text-sm tracking-wider z-50 transition-all duration-300"
      style={{ top: `${topOffset}px`, maxWidth: isCompact ? '200px' : '320px' }}
    >
      <div
        className="p-2 bg-black bg-opacity-80 backdrop-blur-sm"
        style={{ border: `1px solid ${color}`, color }}
      >
        <div className="flex items-center gap-2 mb-1">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: color }} />
          <span className="font-bold">TARGET #{person.id}</span>
          <span className="ml-auto text-xs opacity-60">{Math.round(person.score * 100)}%</span>
        </div>

        {isLoading && <p className="animate-pulse" style={{ color }}>SCANNING...</p>}

        {!isLoading && data && (
          <div className="space-y-1">
            {/* Primary row */}
            <div className="grid grid-cols-2 gap-x-2 text-xs">
              {primaryFields.map(key => (
                <React.Fragment key={key}>
                  <span style={{ color }} className="opacity-70">{key.replace('_', ' ')}</span>
                  <span className="text-white truncate">{data[key]}</span>
                </React.Fragment>
              ))}
            </div>

            {/* Secondary row */}
            {!isCompact && (
              <>
                <div className="border-t opacity-30 my-1" style={{ borderColor: color }} />
                <div className="grid grid-cols-2 gap-x-2 text-xs">
                  {secondaryFields.map(key => (
                    <React.Fragment key={key}>
                      <span style={{ color }} className="opacity-70">{key.replace('_', ' ')}</span>
                      <span className="text-white truncate">{data[key]}</span>
                    </React.Fragment>
                  ))}
                </div>

                {/* Detail fields */}
                <div className="border-t opacity-30 my-1" style={{ borderColor: color }} />
                {detailFields.map(key => (
                  <div key={key} className="text-xs">
                    <span style={{ color }} className="opacity-70">{key.replace('_', ' ')}: </span>
                    <span className="text-white text-xs opacity-90">{data[key]}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Targeting reticle per person ───────────────────────────────────────────
const TargetingReticle: React.FC<{
  person: TrackedPerson;
}> = ({ person }) => {
  const [x, y, width, height] = person.bbox;
  const cx = x + width / 2;
  const cy = y + height / 8;
  const color = person.color;

  return (
    <div
      className="absolute top-0 left-0 z-50 pointer-events-none"
      style={{
        transform: `translate(${cx}px, ${cy}px)`,
        transition: 'transform 0.1s linear',
      }}
    >
      <svg width="160" height="160" viewBox="-80 -80 160 160" className="opacity-80 animate-pulse">
        <circle cx="0" cy="0" r="55" fill="none" stroke={color} strokeWidth="2" strokeDasharray="12 8" />
        <circle cx="0" cy="0" r="50" fill="none" stroke={color} strokeWidth="1" opacity="0.4" />
        <circle cx="0" cy="0" r="8" fill="none" stroke={color} strokeWidth="2" />
        <path d="M -12 0 L 12 0 M 0 -12 L 0 12" stroke={color} strokeWidth="2" />
        <path d="M -65 0 L -48 0 M 65 0 L 48 0 M 0 -65 L 0 -48 M 0 65 L 0 48" stroke={color} strokeWidth="3" />
      </svg>
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 mt-8 px-1 text-xs font-bold"
        style={{ backgroundColor: color, color: '#000' }}
      >
        TGT-{person.id}
      </div>
    </div>
  );
};

// ─── Main HUD frame ─────────────────────────────────────────────────────────
const HudOverlay: React.FC<{
  trackedPersons: TrackedPerson[];
  targetCount: number;
  cameraFacing: CameraFacing;
  isCompact: boolean;
}> = ({ trackedPersons, targetCount, cameraFacing, isCompact }) => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden z-40">
    {/* Main frame border */}
    <div className="absolute inset-2 md:inset-4 border-2 border-red-500 border-opacity-60" />
    <div className="absolute inset-2 md:inset-4 border-8 border-black" />

    {/* Top bar */}
    <div className="absolute top-3 md:top-6 left-1/2 -translate-x-1/2 text-red-500 font-mono text-sm md:text-xl tracking-widest whitespace-nowrap">
      T-800 VISION v2.0
    </div>

    {/* Target counter */}
    <div className="absolute top-3 md:top-6 left-4 md:left-12 text-red-500 font-mono text-xs md:text-sm">
      <span className="opacity-60">TARGETS:</span>{' '}
      <span className="text-white font-bold">{targetCount}</span>
    </div>

    {/* Camera indicator */}
    <div className="absolute top-3 md:top-6 right-4 md:right-12 text-red-500 font-mono text-xs md:text-sm">
      <span className="opacity-60">CAM:</span>{' '}
      <span className="text-white">{cameraFacing === 'environment' ? 'REAR' : 'FRONT'}</span>
    </div>

    {/* Heart rate waveform */}
    <div className="absolute top-10 md:top-14 left-1/2 -translate-x-1/2 text-center text-red-400">
      <svg width="100" height="20" viewBox="0 0 100 20">
        <path
          d="M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10"
          fill="none" stroke="#F87171" strokeWidth="2"
        >
          <animate
            attributeName="d"
            values="M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10;
                    M 0 12 L 10 8 L 20 15 L 30 5 L 40 10 L 50 15 L 60 10 L 70 5 L 80 12 L 90 8 L 100 12;
                    M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10"
            dur="1s" repeatCount="indefinite"
          />
        </path>
      </svg>
      <p className="text-xs">&gt; MULTI-TARGET SCAN</p>
    </div>

    {/* Left power bar */}
    <div className="absolute top-16 left-3 md:left-12 text-red-500 font-mono text-xs md:text-lg">
      <p>100%</p>
      <div className="space-y-1 md:space-y-2 mt-4 md:mt-16">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="w-8 md:w-16 h-2 md:h-3 bg-red-600 opacity-80" />
        ))}
      </div>
      <p className="mt-1 md:mt-2">0%</p>
    </div>

    {/* Per-person analysis panels */}
    {trackedPersons
      .filter(p => p.analysisState !== 'IDLE' || p.analysisData)
      .map((person, idx) => (
        <PersonPanel
          key={person.id}
          person={person}
          index={idx}
          totalPersons={trackedPersons.length}
          isCompact={isCompact}
        />
      ))}

    {/* Per-person reticles */}
    {trackedPersons.map(person => (
      <TargetingReticle key={person.id} person={person} />
    ))}
  </div>
);

// ─── Main component ─────────────────────────────────────────────────────────
const TerminatorVision: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<any>(null);
  const detectionFrameRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef<number>(1);
  const trackedRef = useRef<TrackedPerson[]>([]);

  const [status, setStatus] = useState<string>('INITIALIZING...');
  const [permissionError, setPermissionError] = useState<boolean>(false);
  const [trackedPersons, setTrackedPersons] = useState<TrackedPerson[]>([]);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('environment');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isCompact, setIsCompact] = useState<boolean>(false);

  // Detect if mobile/compact viewport
  useEffect(() => {
    const checkCompact = () => setIsCompact(window.innerWidth < 768);
    checkCompact();
    window.addEventListener('resize', checkCompact);
    return () => window.removeEventListener('resize', checkCompact);
  }, []);

  // ── Crop a person region from the video ───────────────────────────────
  const cropPerson = (bbox: [number, number, number, number]): string => {
    if (!videoRef.current || !canvasRef.current) return '';
    const [x, y, width, height] = bbox;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(video, x, y, width, height, 0, 0, width, height);
    return canvas.toDataURL('image/png').split(',')[1];
  };

  // ── Analyze a single tracked person ───────────────────────────────────
  const handleAnalysis = useCallback(async (personId: number) => {
    const persons = trackedRef.current;
    const target = persons.find(p => p.id === personId);
    if (!target) return;

    target.analysisState = 'ANALYZING';
    setTrackedPersons([...trackedRef.current]);

    const base64Image = cropPerson(target.bbox);
    if (!base64Image) {
      target.analysisState = 'IDLE';
      setTrackedPersons([...trackedRef.current]);
      return;
    }

    const data = await analyzePerson(base64Image);
    // Re-find in case the person was removed during async
    const current = trackedRef.current.find(p => p.id === personId);
    if (!current) return;

    current.analysisData = data;
    current.analysisState = 'DISPLAYING';
    setTrackedPersons([...trackedRef.current]);

    current.displayTimer = setTimeout(() => {
      const still = trackedRef.current.find(p => p.id === personId);
      if (still) {
        still.analysisData = null;
        still.analysisState = 'IDLE';
        still.displayTimer = null;
        setTrackedPersons([...trackedRef.current]);
      }
    }, DISPLAY_DURATION_MS);
  }, []);

  // ── Match detections to tracked persons via IoU ───────────────────────
  const updateTracking = useCallback((detections: DetectedObject[]) => {
    const now = Date.now();
    const persons = trackedRef.current;

    // Filter to people with decent confidence
    const people = detections.filter(d => d.class === 'person' && d.score > 0.5);

    // Match each detection to existing tracked person
    const matched = new Set<number>();
    const usedDetections = new Set<number>();

    for (let di = 0; di < people.length; di++) {
      let bestIdx = -1;
      let bestIoU = IOU_MATCH_THRESHOLD;
      for (let pi = 0; pi < persons.length; pi++) {
        if (matched.has(pi)) continue;
        const iou = computeIoU(people[di].bbox, persons[pi].bbox);
        if (iou > bestIoU) {
          bestIoU = iou;
          bestIdx = pi;
        }
      }
      if (bestIdx >= 0) {
        // Update existing tracked person
        persons[bestIdx].bbox = people[di].bbox;
        persons[bestIdx].score = people[di].score;
        persons[bestIdx].lastSeen = now;
        matched.add(bestIdx);
        usedDetections.add(di);
      }
    }

    // Create new tracked persons for unmatched detections
    for (let di = 0; di < people.length; di++) {
      if (usedDetections.has(di)) continue;
      if (persons.length >= MAX_TRACKED_PERSONS) break;

      const newPerson: TrackedPerson = {
        id: nextIdRef.current++,
        bbox: people[di].bbox,
        score: people[di].score,
        analysisData: null,
        analysisState: 'IDLE',
        displayTimer: null,
        lastSeen: now,
        color: TARGET_COLORS[(nextIdRef.current - 1) % TARGET_COLORS.length],
      };
      persons.push(newPerson);
    }

    // Remove persons not seen recently
    trackedRef.current = persons.filter(p => {
      if (now - p.lastSeen > PERSON_TIMEOUT_MS) {
        if (p.displayTimer) clearTimeout(p.displayTimer);
        return false;
      }
      return true;
    });

    // Trigger analysis for idle persons
    for (const p of trackedRef.current) {
      if (p.analysisState === 'IDLE') {
        handleAnalysis(p.id);
      }
    }

    setTrackedPersons([...trackedRef.current]);
  }, [handleAnalysis]);

  // ── Detection loop ────────────────────────────────────────────────────
  const detectFrame = useCallback(async () => {
    if (!videoRef.current || !modelRef.current || videoRef.current.paused || videoRef.current.ended) {
      detectionFrameRef.current = requestAnimationFrame(detectFrame);
      return;
    }

    const predictions: DetectedObject[] = await modelRef.current.detect(videoRef.current);
    updateTracking(predictions);
    detectionFrameRef.current = requestAnimationFrame(detectFrame);
  }, [updateTracking]);

  // ── Camera + model setup ──────────────────────────────────────────────
  const setupCameraAndModel = useCallback(async (facing: CameraFacing = cameraFacing) => {
    setPermissionError(false);
    setStatus('INITIALIZING...');

    // Stop existing stream
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }

    try {
      setStatus('LOADING AI MODEL...');
      await tf.setBackend('webgl');
      modelRef.current = await cocoSsd.load();

      setStatus('ACCESSING CAMERA...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: facing,
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setStatus('');
          detectionFrameRef.current = requestAnimationFrame(detectFrame);
        };
      }
    } catch (err) {
      console.error(err);
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setStatus('CAMERA PERMISSION DENIED');
          setPermissionError(true);
        } else {
          setStatus(`ERROR: ${err.message}`);
        }
      } else {
        setStatus('AN UNKNOWN ERROR OCCURRED');
      }
    }
  }, [cameraFacing, detectFrame]);

  // ── Toggle camera facing ──────────────────────────────────────────────
  const flipCamera = useCallback(() => {
    const newFacing = cameraFacing === 'user' ? 'environment' : 'user';
    setCameraFacing(newFacing);
    // Clear tracked persons on camera switch
    trackedRef.current.forEach(p => {
      if (p.displayTimer) clearTimeout(p.displayTimer);
    });
    trackedRef.current = [];
    setTrackedPersons([]);
    nextIdRef.current = 1;
    cancelAnimationFrame(detectionFrameRef.current);
    setupCameraAndModel(newFacing);
  }, [cameraFacing, setupCameraAndModel]);

  // ── Toggle fullscreen (for Meta glasses immersion) ────────────────────
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  // ── Mount / unmount ───────────────────────────────────────────────────
  useEffect(() => {
    setupCameraAndModel();
    return () => {
      cancelAnimationFrame(detectionFrameRef.current);
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
      trackedRef.current.forEach(p => {
        if (p.displayTimer) clearTimeout(p.displayTimer);
      });
    };
  }, [setupCameraAndModel]);

  // Listen for fullscreen exit
  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const targetCount = trackedPersons.length;

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center justify-center bg-black ${
        isFullscreen ? 'w-screen h-screen' : 'w-full max-w-5xl mx-auto aspect-video'
      } border-2 border-red-900 shadow-lg shadow-red-500/20`}
    >
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        style={{ filter: 'grayscale(50%) brightness(0.7) contrast(1.2)' }}
        autoPlay
        playsInline
        muted
      />
      <canvas ref={canvasRef} className="hidden" />

      <div className="absolute inset-0 w-full h-full overflow-hidden">
        <HudOverlay
          trackedPersons={trackedPersons}
          targetCount={targetCount}
          cameraFacing={cameraFacing}
          isCompact={isCompact}
        />

        {/* Status messages */}
        {status && (
          <StatusText>
            <p className="text-xl md:text-2xl text-red-500 font-bold tracking-widest animate-pulse">{status}</p>
            {permissionError && (
              <div className="mt-4">
                <p className="text-sm md:text-lg font-normal mb-4 text-red-400">
                  Grant camera access in your browser settings and try again.
                </p>
                <button
                  onClick={() => setupCameraAndModel()}
                  className="bg-red-700 hover:bg-red-600 text-white font-bold py-2 px-4 border border-red-500 rounded"
                >
                  Retry Initialization
                </button>
              </div>
            )}
          </StatusText>
        )}
        {!status && targetCount === 0 && (
          <StatusText>
            <p className="text-xl md:text-2xl text-red-500 font-bold tracking-widest animate-pulse">
              ACQUIRING TARGETS...
            </p>
          </StatusText>
        )}
      </div>

      {/* ── Control bar (Android touch controls) ──────────────────────── */}
      {!status && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3 z-50">
          <button
            onClick={flipCamera}
            className="bg-black bg-opacity-60 border border-red-500 text-red-400 font-mono text-xs md:text-sm px-3 py-2 rounded-md active:bg-red-900 transition-colors"
            aria-label="Switch camera"
          >
            FLIP CAM
          </button>
          <button
            onClick={toggleFullscreen}
            className="bg-black bg-opacity-60 border border-red-500 text-red-400 font-mono text-xs md:text-sm px-3 py-2 rounded-md active:bg-red-900 transition-colors"
            aria-label="Toggle fullscreen"
          >
            {isFullscreen ? 'EXIT FS' : 'FULLSCREEN'}
          </button>
        </div>
      )}
    </div>
  );
};

export default TerminatorVision;
