export function soundEnabled(): boolean {
  return localStorage.getItem('kuixiang-sound') === 'on';
}

declare global {
  interface Window {
    __kuixiangTone?: { freq: number; peak: number; state: string };
  }
}

export function playTone(frequency = 520, seconds = 0.12) {
  if (!soundEnabled()) return;
  const Ctx = window.AudioContext;
  const ctx = new Ctx();
  void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(analyser);
  analyser.connect(ctx.destination);
  window.__kuixiangTone = { freq: frequency, peak: 0, state: ctx.state };
  const sample = () => {
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    let peak = 0;
    for (const value of buf) peak = Math.max(peak, Math.abs(value));
    if (window.__kuixiangTone) {
      window.__kuixiangTone.peak = Math.max(window.__kuixiangTone.peak, peak);
      window.__kuixiangTone.state = ctx.state;
    }
  };
  window.setTimeout(sample, 40);
  window.setTimeout(sample, 90);
  osc.start();
  osc.stop(ctx.currentTime + seconds + 0.02);
  osc.onended = () => void ctx.close();
}
