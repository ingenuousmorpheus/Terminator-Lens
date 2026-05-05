// SpeechSynthesis wrapper tuned for a cold, mechanical T-800 readback.

let enabled = false;
let preferredVoice: SpeechSynthesisVoice | null = null;

const pickVoice = () => {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;
  // Prefer a deep male English voice if available.
  preferredVoice =
    voices.find(v => /en/i.test(v.lang) && /(daniel|alex|fred|google.*us.*english|microsoft.*david)/i.test(v.name)) ||
    voices.find(v => /en/i.test(v.lang)) ||
    voices[0];
};

if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

export const speech = {
  setEnabled: (v: boolean) => { enabled = v; if (!v) window.speechSynthesis?.cancel(); },
  isEnabled: () => enabled,
  say: (text: string) => {
    if (!enabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.85;
    u.pitch = 0.4;
    u.volume = 0.9;
    if (preferredVoice) u.voice = preferredVoice;
    window.speechSynthesis.speak(u);
  },
};
