export function soundEnabled(): boolean {
  return localStorage.getItem('kuixiang-sound') === 'on';
}

export function playTone(frequency = 520, seconds = 0.12) {
  if (!soundEnabled()) return;
  const Ctx = window.AudioContext;
  const ctx = new Ctx();
  void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds + 0.02);
  osc.onended = () => void ctx.close();
}
