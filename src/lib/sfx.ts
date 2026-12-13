let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, delay = 0) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const ychaSfx = {
  tear() {
    tone(240, 0.09, 'sawtooth', 0.09, 0);
    tone(480, 0.14, 'triangle', 0.1, 0.06);
    tone(860, 0.25, 'sine', 0.12, 0.12);
  },
  flip(tier: string) {
    if (tier === 'MR' || tier === 'LR') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, i * 0.065));
    } else if (tier === 'UR' || tier === 'SSR') {
      [440, 554.37, 659.25, 880].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, i * 0.055));
    } else {
      tone(520, 0.1, 'triangle', 0.06, 0);
    }
  },
  enhanceCharge() {
    [220, 277, 330, 440, 554].forEach((f, i) => tone(f, 0.18, 'sine', 0.06, i * 0.16));
  },
  enhanceResult(ok: boolean) {
    if (ok) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, i * 0.06));
    } else {
      tone(190, 0.22, 'sawtooth', 0.08, 0);
      tone(130, 0.32, 'sawtooth', 0.07, 0.12);
    }
  },
  fuseMythic() {
    [261.6, 329.6, 392.0, 523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) =>
      tone(f, 0.42, 'triangle', 0.11, i * 0.085)
    );
  },
};
