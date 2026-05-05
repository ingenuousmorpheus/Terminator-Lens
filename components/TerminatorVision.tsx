import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { analyzePerson } from '../services/geminiService';
import { sfx } from '../services/audioService';
import { speech } from '../services/speechService';
import { BOOT_SEQUENCE, DIRECTIVES_TICKER } from '../constants';
import type { AnalysisData, DetectedObject, VisionMode, VisionTheme } from '../types';

// Declare globals from CDN scripts
declare var cocoSsd: any;
declare var tf: any;

// ---------------------------------------------------------------------------
// Themes — Cameron loved his color discipline. T-800 red, T-1000 cyan/silver,
// NIGHT for the green-phosphor NV vibe (Aliens, T2 endo POV).
// ---------------------------------------------------------------------------
const THEMES: Record<VisionMode, VisionTheme> = {
  T800:  { name: 'T-800',  rgb: '239,68,68',   accent: '250,204,21',  filter: 'grayscale(60%) brightness(0.65) contrast(1.35) sepia(0.25) hue-rotate(-30deg) saturate(1.4)', label: 'CYBERDYNE 101' },
  T1000: { name: 'T-1000', rgb: '125,211,252', accent: '255,255,255', filter: 'grayscale(70%) brightness(0.85) contrast(1.2) hue-rotate(180deg)', label: 'MIMETIC POLY-ALLOY' },
  NIGHT: { name: 'NIGHT',  rgb: '34,197,94',   accent: '163,230,53',  filter: 'grayscale(100%) brightness(1.1) contrast(1.6) sepia(0.6) hue-rotate(50deg) saturate(2.5)', label: 'NV / IR COMPOSITE' },
};

// ---------------------------------------------------------------------------
// Util: render a HEX/ASM stream column (the iconic 6502 you saw scrolling
// in the T-800 POV when he scanned the bar in T2).
// ---------------------------------------------------------------------------
const HEX_LINES = [
  'A1 4F 8C 7E 02 FF', 'JSR $C000', 'LDA #$7F', 'STA $0400',
  'CMP #$FF', 'BNE $C00A', 'PHA TAX', 'NOP NOP NOP',
  '4C 5A E7 91 03 BB', 'INX DEX', 'ROL A', 'ASL $0200',
  'CYBERDYNE 0x00C7', 'SKYNET CORE', 'NEURAL.NET v9.4', 'TRGT.LOCK 0xDEAD',
  '7F 3A 1C 90 FE 11', 'SBC #$01', 'BCC $C022', 'RTS', 'BRK',
];

const HexStream: React.FC<{ side: 'left' | 'right'; theme: VisionTheme }> = ({ side, theme }) => {
  const lines = useMemo(() => Array.from({ length: 60 }, () => HEX_LINES[Math.floor(Math.random() * HEX_LINES.length)]), []);
  return (
    <div
      className={`absolute top-0 ${side}-0 h-full w-20 overflow-hidden pointer-events-none z-30 opacity-40`}
      style={{ color: `rgb(${theme.rgb})`, fontFamily: 'monospace', fontSize: '10px', lineHeight: '14px', textAlign: side === 'left' ? 'left' : 'right', padding: '0 6px', textShadow: `0 0 4px rgb(${theme.rgb})` }}
    >
      <div className="tl-hexscroll">
        {lines.map((l, i) => <div key={i}>{l}</div>)}
        {lines.map((l, i) => <div key={`b${i}`}>{l}</div>)}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Compass / heading strip — synthesized from devices that don't expose a real
// magnetometer in the browser. Just give it that gimballed-helmet feel.
// ---------------------------------------------------------------------------
const Compass: React.FC<{ heading: number; theme: VisionTheme }> = ({ heading, theme }) => {
  const dirs = ['N', '15', '30', '45', '60', '75', 'E', '105', '120', '135', '150', '165', 'S', '195', '210', '225', '240', '255', 'W', '285', '300', '315', '330', '345'];
  return (
    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-80 h-6 overflow-hidden pointer-events-none z-40"
         style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 4px rgb(${theme.rgb})` }}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 h-full" style={{ width: '1440px', transform: `translateX(${-heading * 4 - 720 + 160}px)` }}>
        <div className="relative h-full">
          {dirs.map((d, i) => (
            <div key={i} className="absolute top-0 text-xs font-mono" style={{ left: `${i * 60}px` }}>
              <div className="text-center w-4 -translate-x-1/2">|</div>
              <div className="text-center w-8 -translate-x-1/2 -ml-2">{d}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 text-sm">▼</div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Threat-coded badge
// ---------------------------------------------------------------------------
const threatColor = (level: string) => {
  switch (level?.toUpperCase()) {
    case 'HOSTILE':  return '255,40,40';
    case 'FRIENDLY': return '40,255,120';
    case 'NEUTRAL':  return '250,204,21';
    default:         return '180,180,180';
  }
};

// ---------------------------------------------------------------------------
// Subject analysis matrix — the rich data card on the right side.
// ---------------------------------------------------------------------------
const AnalysisMatrix: React.FC<{ data: AnalysisData | null; isLoading: boolean; theme: VisionTheme }> = ({ data, isLoading, theme }) => {
  const rows: [string, string][] = data
    ? [
        ['AGE', data.AGE], ['HEIGHT', data.HEIGHT], ['WEIGHT', data.WEIGHT],
        ['RACE', data.RACE], ['HAIR', data.HAIR_COLOR], ['SHIRT', data.SHIRT_COLOR],
        ['MOOD', data.MOOD], ['EQUIP', data.EQUIPMENT], ['FEAT', data.FEATURES],
      ]
    : [];

  return (
    <div className="absolute top-12 right-24 w-72 z-50 font-mono text-[11px] tracking-wider"
         style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 6px rgba(${theme.rgb},0.8)` }}>
      <div className="border p-2 bg-black/40 backdrop-blur-[1px]" style={{ borderColor: `rgb(${theme.rgb})` }}>
        <div className="flex justify-between items-center border-b pb-1 mb-1" style={{ borderColor: `rgba(${theme.rgb},0.5)` }}>
          <span className="text-sm font-bold">SUBJECT ANALYSIS</span>
          <span className="text-[10px] opacity-70">{isLoading ? 'SCAN..' : data ? 'MATCH' : 'IDLE'}</span>
        </div>

        {isLoading && <div className="animate-pulse py-2 text-center">PROCESSING NEURAL NET...</div>}

        {!isLoading && data && (
          <>
            {/* Threat / Directive header */}
            <div className="flex gap-2 mb-2">
              <div className="flex-1 px-2 py-1 text-center font-bold border"
                   style={{ color: `rgb(${threatColor(data.THREAT_LEVEL)})`, borderColor: `rgb(${threatColor(data.THREAT_LEVEL)})`, textShadow: `0 0 8px rgb(${threatColor(data.THREAT_LEVEL)})` }}>
                {data.THREAT_LEVEL}
              </div>
              <div className="flex-1 px-2 py-1 text-center font-bold border bg-black/60"
                   style={{ color: `rgb(${theme.accent})`, borderColor: `rgb(${theme.accent})` }}>
                {data.DIRECTIVE}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
              {rows.map(([k, v]) => (
                <React.Fragment key={k}>
                  <div className="opacity-70">{k}</div>
                  <div className="text-white truncate" title={v}>{v}</div>
                </React.Fragment>
              ))}
            </div>

            <div className="mt-2 pt-1 border-t opacity-90 text-[10px]" style={{ borderColor: `rgba(${theme.rgb},0.5)` }}>
              <div className="opacity-70">// ARCHIVE NOTE</div>
              <div className="text-white">{data.NOTES}</div>
            </div>
          </>
        )}

        {!isLoading && !data && (
          <div className="py-2 text-center opacity-60">AWAITING SUBJECT</div>
        )}
      </div>

      {/* Decorative hook line */}
      <div className="absolute top-full right-0 w-20 h-12 border-l border-b" style={{ borderColor: `rgba(${theme.rgb},0.7)` }}></div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Targeting reticle - locks on primary subject
// ---------------------------------------------------------------------------
const TargetingReticle: React.FC<{ box: [number, number, number, number]; theme: VisionTheme; threat: string }> = ({ box, theme, threat }) => {
  const [x, y, w, h] = box;
  const cx = x + w / 2;
  const cy = y + h / 8;
  const color = threat ? threatColor(threat) : theme.rgb;

  return (
    <div className="absolute top-0 left-0 z-50 pointer-events-none" style={{ transform: `translate(${cx}px, ${cy}px)`, transition: 'transform 80ms linear', color: `rgb(${color})` }}>
      <svg width="220" height="220" viewBox="-110 -110 220 220" className="opacity-90">
        {/* outer rotating ring */}
        <g className="tl-spin-slow">
          <circle r="80" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 8" />
        </g>
        <circle r="74" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        <circle r="12" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M -18 0 L 18 0 M 0 -18 L 0 18" stroke="currentColor" strokeWidth="2" />
        {/* corner markers */}
        <path d="M -90 -90 L -70 -90 L -90 -90 L -90 -70" stroke="currentColor" strokeWidth="2" />
        <path d="M  90 -90 L  70 -90 L  90 -90 L  90 -70" stroke="currentColor" strokeWidth="2" />
        <path d="M -90  90 L -70  90 L -90  90 L -90  70" stroke="currentColor" strokeWidth="2" />
        <path d="M  90  90 L  70  90 L  90  90 L  90  70" stroke="currentColor" strokeWidth="2" />
        {/* tick marks */}
        <path d="M -88 0 L -78 0 M 78 0 L 88 0 M 0 -88 L 0 -78 M 0 78 L 0 88" stroke="currentColor" strokeWidth="3" />
      </svg>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 mt-12 px-1 text-[10px] font-bold" style={{ background: `rgb(${theme.accent})`, color: '#000' }}>
        x2 MAG · LOCK
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Box around every detected object (multi-target awareness)
// ---------------------------------------------------------------------------
const ObjectBoxes: React.FC<{ objects: DetectedObject[]; theme: VisionTheme; primary: DetectedObject | null }> = ({ objects, theme, primary }) => (
  <div className="absolute inset-0 pointer-events-none z-40">
    {objects.map((o, i) => {
      const [x, y, w, h] = o.bbox;
      const isPrimary = primary && primary.bbox[0] === o.bbox[0] && primary.bbox[1] === o.bbox[1];
      const color = isPrimary ? `rgb(${theme.accent})` : `rgba(${theme.rgb},0.7)`;
      return (
        <div key={i} className="absolute font-mono" style={{ left: x, top: y, width: w, height: h, border: `1px solid ${color}`, color, fontSize: 10, textShadow: `0 0 4px ${color}` }}>
          <div className="absolute -top-4 left-0 px-1 bg-black/70 whitespace-nowrap">
            {o.class.toUpperCase()} · {(o.score * 100).toFixed(0)}%
          </div>
        </div>
      );
    })}
  </div>
);

// ---------------------------------------------------------------------------
// Boot Sequence — Cameron loved a slow, mechanical wake-up
// ---------------------------------------------------------------------------
const BootScreen: React.FC<{ theme: VisionTheme; onDone: () => void }> = ({ theme, onDone }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    sfx.boot();
    const id = setInterval(() => {
      setIdx(i => {
        if (i >= BOOT_SEQUENCE.length) { clearInterval(id); onDone(); return i; }
        sfx.click();
        return i + 1;
      });
    }, 220);
    return () => clearInterval(id);
  }, [onDone]);

  return (
    <div className="absolute inset-0 z-[60] flex flex-col items-start justify-center p-12 bg-black font-mono text-sm"
         style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 8px rgb(${theme.rgb})` }}>
      {BOOT_SEQUENCE.slice(0, idx).map((line, i) => (
        <div key={i} className="leading-6">&gt; {line} <span className="opacity-60">[OK]</span></div>
      ))}
      <div className="mt-2 animate-pulse">_</div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
const TerminatorVision: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modelRef = useRef<any>(null);
  const detectionFrameRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const analysisTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analysisStateRef = useRef<'IDLE' | 'ANALYZING' | 'DISPLAYING'>('IDLE');
  const lastFrameTimeRef = useRef<number>(performance.now());
  const fpsAvgRef = useRef<number>(0);

  const [status, setStatus] = useState<string>('INITIALIZING');
  const [permissionError, setPermissionError] = useState<boolean>(false);
  const [person, setPerson] = useState<DetectedObject | null>(null);
  const [objects, setObjects] = useState<DetectedObject[]>([]);
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [mode, setMode] = useState<VisionMode>('T800');
  const [voice, setVoice] = useState<boolean>(false);
  const [showBoot, setShowBoot] = useState<boolean>(true);
  const [frozen, setFrozen] = useState<boolean>(false);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [heading, setHeading] = useState(0);
  const [now, setNow] = useState<Date>(new Date());
  const [fps, setFps] = useState(0);
  const [analysisLatency, setAnalysisLatency] = useState<number | null>(null);
  const [missionElapsed, setMissionElapsed] = useState(0);

  const theme = THEMES[mode];

  // Clock + ticker + drifting compass heading
  useEffect(() => {
    const c = setInterval(() => setNow(new Date()), 500);
    const t = setInterval(() => setTickerIdx(i => (i + 1) % DIRECTIVES_TICKER.length), 3500);
    const m = setInterval(() => setMissionElapsed(s => s + 1), 1000);
    let h = 0;
    const hi = setInterval(() => { h = (h + (Math.random() - 0.5) * 6 + 360) % 360; setHeading(h); }, 600);
    return () => { clearInterval(c); clearInterval(t); clearInterval(m); clearInterval(hi); };
  }, []);

  const cropPerson = (bbox: [number, number, number, number]): string => {
    const [x, y, w, h] = bbox;
    if (!videoRef.current || !canvasRef.current) return '';
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(video, x, y, w, h, 0, 0, w, h);
    return canvas.toDataURL('image/png').split(',')[1];
  };

  const handleAnalysis = useCallback(async (detected: DetectedObject) => {
    analysisStateRef.current = 'ANALYZING';
    setIsAnalyzing(true);
    sfx.targetLock();
    const t0 = performance.now();
    const base64Image = cropPerson(detected.bbox);

    if (base64Image) {
      const data = await analyzePerson(base64Image);
      setAnalysisLatency(Math.round(performance.now() - t0));
      setAnalysisData(data);
      setIsAnalyzing(false);
      analysisStateRef.current = 'DISPLAYING';

      if (data.THREAT_LEVEL === 'HOSTILE') sfx.threatAlert();
      if (speech.isEnabled()) {
        speech.say(`Subject acquired. Threat level ${data.THREAT_LEVEL}. Directive ${data.DIRECTIVE}. ${data.NOTES}`);
      }

      analysisTimerRef.current = setTimeout(() => {
        setAnalysisData(null);
        analysisStateRef.current = 'IDLE';
        analysisTimerRef.current = null;
      }, 12000);
    } else {
      setIsAnalyzing(false);
      analysisStateRef.current = 'IDLE';
    }
  }, []);

  const detectFrame = useCallback(async () => {
    if (!videoRef.current || !modelRef.current || videoRef.current.paused || videoRef.current.ended) {
      detectionFrameRef.current = requestAnimationFrame(detectFrame);
      return;
    }
    if (frozen) {
      detectionFrameRef.current = requestAnimationFrame(detectFrame);
      return;
    }

    // FPS
    const t = performance.now();
    const dt = t - lastFrameTimeRef.current;
    lastFrameTimeRef.current = t;
    const inst = 1000 / Math.max(dt, 1);
    fpsAvgRef.current = fpsAvgRef.current * 0.9 + inst * 0.1;

    const model = modelRef.current;
    const predictions: DetectedObject[] = await model.detect(videoRef.current);
    setObjects(predictions);
    setFps(fpsAvgRef.current);

    const detectedPerson = predictions
      .filter(p => p.class === 'person' && p.score > 0.6)
      .sort((a, b) => (b.bbox[2] * b.bbox[3]) - (a.bbox[2] * a.bbox[3]))[0];

    if (detectedPerson) {
      setPerson(detectedPerson);
      if (analysisStateRef.current === 'IDLE') handleAnalysis(detectedPerson);
    } else {
      setPerson(null);
    }

    detectionFrameRef.current = requestAnimationFrame(detectFrame);
  }, [handleAnalysis, frozen]);

  const setupCameraAndModel = useCallback(async () => {
    setPermissionError(false);
    setStatus('INITIALIZING');

    try {
      setStatus('LOADING NEURAL NET');
      await tf.setBackend('webgl');
      modelRef.current = await cocoSsd.load();

      setStatus('ACCESSING OPTICAL SENSOR');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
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
          setStatus('OPTICAL SENSOR ACCESS DENIED');
          setPermissionError(true);
        } else {
          setStatus(`ERROR: ${err.message}`);
        }
      } else {
        setStatus('UNKNOWN FAULT');
      }
    }
  }, [detectFrame]);

  useEffect(() => {
    setupCameraAndModel();
    return () => {
      cancelAnimationFrame(detectionFrameRef.current);
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(t => t.stop());
      }
      if (analysisTimerRef.current) clearTimeout(analysisTimerRef.current);
    };
  }, [setupCameraAndModel]);

  // Keyboard hotkeys (helps in dev; harmless on glasses)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') setMode('T800');
      else if (e.key === '2') setMode('T1000');
      else if (e.key === '3') setMode('NIGHT');
      else if (e.key === ' ') { setFrozen(f => !f); sfx.click(); }
      else if (e.key.toLowerCase() === 'v') { const next = !speech.isEnabled(); speech.setEnabled(next); setVoice(next); sfx.click(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const distanceFt = useMemo(() => {
    if (!person || !videoRef.current) return null;
    const h = person.bbox[3];
    const vh = videoRef.current.videoHeight || 720;
    const ratio = h / vh;
    // crude monocular estimate: 6ft subject filling frame ≈ 3ft away
    return ratio > 0 ? Math.max(2, Math.round(6 / ratio * 0.5)) : null;
  }, [person]);

  const fmtTime = (d: Date) =>
    `${d.getUTCFullYear()}.${String(d.getUTCMonth()+1).padStart(2,'0')}.${String(d.getUTCDate()).padStart(2,'0')} ${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')}:${String(d.getUTCSeconds()).padStart(2,'0')}Z`;

  const fmtElapsed = (s: number) => `T+${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

  return (
    <div ref={containerRef} className="w-full max-w-6xl mx-auto aspect-video relative flex items-center justify-center bg-black tl-root"
         style={{ border: `2px solid rgba(${theme.rgb},0.6)`, boxShadow: `0 0 40px rgba(${theme.rgb},0.35), inset 0 0 80px rgba(${theme.rgb},0.15)` }}>
      {/* Inline CSS — keeps everything self-contained, no extra files. */}
      <style>{`
        @keyframes tl-scan { 0% { transform: translateY(-100%);} 100% { transform: translateY(100%);} }
        @keyframes tl-flicker { 0%,100%{opacity:.97} 47%{opacity:.97} 48%{opacity:.4} 49%{opacity:.97} 92%{opacity:.97} 93%{opacity:.7} 94%{opacity:1} }
        @keyframes tl-hex { 0%{transform:translateY(0)} 100%{transform:translateY(-50%)} }
        @keyframes tl-spin-slow { from{transform:rotate(0)} to{transform:rotate(360deg)} }
        .tl-scanlines { background: repeating-linear-gradient(to bottom, rgba(0,0,0,0.0) 0px, rgba(0,0,0,0.0) 2px, rgba(0,0,0,0.35) 3px, rgba(0,0,0,0.0) 4px); }
        .tl-scanbar { position:absolute; left:0; right:0; height:30%; background:linear-gradient(to bottom, transparent, rgba(255,255,255,0.06), transparent); animation: tl-scan 4s linear infinite; pointer-events:none; }
        .tl-flicker { animation: tl-flicker 6s infinite; }
        .tl-hexscroll { animation: tl-hex 18s linear infinite; }
        .tl-spin-slow { animation: tl-spin-slow 10s linear infinite; transform-origin: 0 0; }
        .tl-vignette { background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.85) 100%); }
        .tl-chromab { mix-blend-mode: screen; opacity: 0.18; pointer-events:none; }
      `}</style>

      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        style={{ filter: theme.filter }}
        autoPlay playsInline muted
      />
      <canvas ref={canvasRef} className="hidden" />

      <div className="absolute inset-0 w-full h-full overflow-hidden tl-flicker">
        {/* CRT scanlines */}
        <div className="absolute inset-0 tl-scanlines pointer-events-none z-10" />
        {/* Roving scan bar */}
        <div className="tl-scanbar z-10" />
        {/* Vignette */}
        <div className="absolute inset-0 tl-vignette pointer-events-none z-10" />
        {/* Chromatic aberration cast */}
        <div className="absolute inset-0 tl-chromab z-10" style={{ background: `linear-gradient(90deg, rgba(${theme.rgb},0.25), transparent 8%, transparent 92%, rgba(${theme.accent},0.25))` }} />

        {/* Frame */}
        <div className="absolute inset-3 pointer-events-none z-20" style={{ border: `1px solid rgba(${theme.rgb},0.7)` }} />
        <div className="absolute inset-4 pointer-events-none z-20 border-8 border-black" />

        {/* Hex streams */}
        <HexStream side="left" theme={theme} />
        <HexStream side="right" theme={theme} />

        {/* Top: title + compass + clock */}
        <div className="absolute top-2 left-12 font-mono text-xs z-50 leading-tight"
             style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 4px rgb(${theme.rgb})` }}>
          <div className="text-base font-bold tracking-widest">{theme.label}</div>
          <div className="opacity-80">VISION MODE: {theme.name}</div>
          <div className="opacity-60">{fmtTime(now)} · {fmtElapsed(missionElapsed)}</div>
        </div>

        <Compass heading={heading} theme={theme} />

        {/* Top right: telemetry */}
        <div className="absolute top-2 right-24 font-mono text-[11px] z-50 text-right leading-tight"
             style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 4px rgb(${theme.rgb})` }}>
          <div className="text-sm font-bold">SKYNET TAC-LINK</div>
          <div className="opacity-80">FPS {fps.toFixed(1)} · DET {objects.length}</div>
          <div className="opacity-80">LAT {analysisLatency != null ? `${analysisLatency}ms` : '—'}</div>
          <div className="opacity-80">RNG {distanceFt != null ? `${distanceFt}ft` : '—'} · HDG {Math.round(heading).toString().padStart(3,'0')}°</div>
          <div className="opacity-60">LAT 34.0522°N LON 118.2437°W</div>
        </div>

        {/* Left side bar - waveform + power */}
        <div className="absolute top-28 left-6 font-mono text-xs z-40"
             style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 4px rgb(${theme.rgb})` }}>
          <div className="opacity-80">PWR</div>
          <div className="space-y-1 mt-1">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="w-12 h-2" style={{ background: `rgba(${theme.rgb},${0.95 - i*0.08})` }} />
            ))}
          </div>
          <div className="mt-2 opacity-80">CPU</div>
          <svg width="60" height="20" viewBox="0 0 100 20" className="mt-1">
            <path d="M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10" fill="none" stroke={`rgb(${theme.rgb})`} strokeWidth="2">
              <animate attributeName="d"
                values="M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10;
                        M 0 12 L 10 8 L 20 15 L 30 5 L 40 10 L 50 15 L 60 10 L 70 5 L 80 12 L 90 8 L 100 12;
                        M 0 10 L 10 15 L 20 5 L 30 15 L 40 10 L 50 12 L 60 8 L 70 15 L 80 5 L 90 10 L 100 10"
                dur="1.2s" repeatCount="indefinite" />
            </path>
          </svg>
        </div>

        {/* Multi-object boxes (under reticle) */}
        <ObjectBoxes objects={objects} theme={theme} primary={person} />

        {/* Subject analysis matrix */}
        <AnalysisMatrix data={analysisData} isLoading={isAnalyzing} theme={theme} />

        {/* Reticle */}
        {person && <TargetingReticle box={person.bbox} theme={theme} threat={analysisData?.THREAT_LEVEL || ''} />}

        {/* Bottom directive ticker */}
        <div className="absolute bottom-6 left-12 right-24 font-mono text-xs z-50 flex items-center gap-3"
             style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 6px rgb(${theme.rgb})` }}>
          <span style={{ background: `rgb(${theme.accent})`, color: '#000' }} className="px-2 py-0.5 font-bold">SKYNET</span>
          <span className="truncate">&gt; {DIRECTIVES_TICKER[tickerIdx]}</span>
          {frozen && <span className="ml-auto px-2 py-0.5 border" style={{ borderColor: `rgb(${theme.accent})`, color: `rgb(${theme.accent})` }}>FRAME LOCK</span>}
        </div>

        {/* Control bar */}
        <div className="absolute bottom-2 left-12 right-12 z-50 flex justify-between items-center font-mono text-[10px]"
             style={{ color: `rgb(${theme.rgb})` }}>
          <div className="flex gap-2">
            {(Object.keys(THEMES) as VisionMode[]).map(k => (
              <button key={k}
                onClick={() => { setMode(k); sfx.click(); }}
                className="px-2 py-1 border"
                style={{ borderColor: mode === k ? `rgb(${THEMES[k].accent})` : `rgba(${THEMES[k].rgb},0.6)`,
                         color: mode === k ? '#000' : `rgb(${THEMES[k].rgb})`,
                         background: mode === k ? `rgb(${THEMES[k].accent})` : 'transparent' }}>
                [{k}]
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setFrozen(f => !f); sfx.click(); }}
              className="px-2 py-1 border"
              style={{ borderColor: `rgba(${theme.rgb},0.7)` }}>{frozen ? 'RESUME [SPC]' : 'FREEZE [SPC]'}</button>
            <button onClick={() => { const n = !voice; speech.setEnabled(n); setVoice(n); sfx.click(); }}
              className="px-2 py-1 border"
              style={{ borderColor: `rgba(${theme.rgb},0.7)`, color: voice ? '#000' : `rgb(${theme.rgb})`, background: voice ? `rgb(${theme.accent})` : 'transparent' }}>
              VOICE [V] {voice ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Boot screen overlay */}
        {showBoot && !status && <BootScreen theme={theme} onDone={() => setShowBoot(false)} />}

        {/* Loading / error overlay */}
        {status && (
          <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-black/80 text-center">
            <p className="text-2xl font-bold tracking-widest animate-pulse" style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 10px rgb(${theme.rgb})` }}>{status}</p>
            {permissionError && (
              <div className="mt-4">
                <p className="text-base mb-3" style={{ color: `rgb(${theme.rgb})` }}>Grant camera access in browser settings, then retry.</p>
                <button onClick={setupCameraAndModel}
                  className="font-bold py-2 px-4 border"
                  style={{ background: `rgb(${theme.rgb})`, color: '#000', borderColor: `rgb(${theme.rgb})` }}>
                  RETRY INITIALIZATION
                </button>
              </div>
            )}
          </div>
        )}

        {!status && !showBoot && !person && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
            <p className="text-2xl font-bold tracking-widest animate-pulse" style={{ color: `rgb(${theme.rgb})`, textShadow: `0 0 10px rgb(${theme.rgb})` }}>ACQUIRING TARGET</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default TerminatorVision;
