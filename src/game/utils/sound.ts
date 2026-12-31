let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sound = {
  click() {
    playTone(520, 0.06, 'triangle', 0.06);
  },
  step() {
    playTone(420, 0.07, 'sine', 0.06);
  },
  dice() {
    [320, 440, 380, 520, 460].forEach((f, i) => playTone(f, 0.05, 'triangle', 0.05, i * 0.045));
  },
  correct() {
    playTone(523.25, 0.14, 'triangle', 0.09, 0);
    playTone(659.25, 0.14, 'triangle', 0.09, 0.09);
    playTone(783.99, 0.24, 'triangle', 0.1, 0.18);
  },
  wrong() {
    playTone(260, 0.16, 'sawtooth', 0.06, 0);
    playTone(200, 0.28, 'sawtooth', 0.06, 0.12);
  },
  ladder() {
    [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => playTone(f, 0.12, 'triangle', 0.08, i * 0.07));
  },
  snake() {
    [520, 440, 370, 300, 220].forEach((f, i) => playTone(f, 0.13, 'sawtooth', 0.05, i * 0.07));
  },
  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.3, 0.48, 0.6];
    notes.forEach((f, i) => playTone(f, i === notes.length - 1 ? 0.5 : 0.16, 'triangle', 0.1, delays[i]));
  },
};
