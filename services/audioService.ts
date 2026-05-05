// Web Audio synthesizer for tactical SFX. No assets, fully procedural.

let ctx: AudioContext | null = null;

const getCtx = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = (window.AudioContext || (window as any).webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

const beep = (freq: number, duration: number, type: OscillatorType = 'square', gain = 0.04, delay = 0) => {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
};

export const sfx = {
  unlock: () => { void getCtx(); }, // call from a user gesture to unlock

  scanPing: () => {
    beep(880, 0.07, 'sine', 0.03);
    beep(1320, 0.07, 'sine', 0.025, 0.05);
  },

  targetLock: () => {
    beep(440, 0.06, 'square', 0.04);
    beep(660, 0.06, 'square', 0.04, 0.07);
    beep(990, 0.12, 'square', 0.05, 0.14);
  },

  threatAlert: () => {
    beep(220, 0.18, 'sawtooth', 0.06);
    beep(180, 0.18, 'sawtooth', 0.06, 0.2);
  },

  click: () => beep(1200, 0.03, 'square', 0.02),

  boot: () => {
    [261, 329, 392, 523].forEach((f, i) => beep(f, 0.08, 'square', 0.03, i * 0.09));
  },
};
