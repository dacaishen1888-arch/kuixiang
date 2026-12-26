const KEY = 'kuixiang-sound';
export const SOUND_CHANGE_EVENT = 'kuixiang-sound-change';

/** 仪式音效默认开启；只有用户明确关过（存了 'off'）才保持关闭。 */
export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(next: boolean): void {
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off');
  } catch { /* 存储不可用时只同步本次会话状态 */ }
  window.dispatchEvent(new CustomEvent<boolean>(SOUND_CHANGE_EVENT, { detail: next }));
  if (next) void unlockAudioContext();
}

declare global {
  interface Window {
    __kuixiangTone?: { freq: number; peak: number; state: string };
    webkitAudioContext?: typeof AudioContext;
  }
}

let sharedCtx: AudioContext | null = null;

/** 全站共用一个 AudioContext 单例，避免每次新建在非手势回调里被浏览器挂起。 */
export function getAudioContext(): AudioContext | null {
  if (sharedCtx && sharedCtx.state !== 'closed') return sharedCtx;
  const Ctx = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctx) return null;
  sharedCtx = new Ctx();
  return sharedCtx;
}

/** 在用户手势里创建并 resume 单例，之后 setTimeout 里的音效也能真响。 */
export async function unlockAudioContext(): Promise<AudioContext | null> {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state !== 'running') {
    try {
      await ctx.resume();
    } catch { /* 浏览器拒绝时保持挂起，下一次手势再试 */ }
  }
  return ctx;
}

let unlockInstalled = false;

/** 首次 pointer/key/touch 手势解锁；音效关着时不创建上下文。返回卸载函数。 */
export function installSoundUnlock(): () => void {
  if (unlockInstalled) return () => {};
  unlockInstalled = true;
  const events = ['pointerdown', 'keydown', 'touchend'] as const;
  const cleanup = () => {
    unlockInstalled = false;
    for (const name of events) window.removeEventListener(name, handler, true);
  };
  const handler = () => {
    if (!soundEnabled()) return;
    void unlockAudioContext().then((ctx) => {
      if (ctx?.state === 'running') cleanup();
    });
  };
  for (const name of events) window.addEventListener(name, handler, { capture: true, passive: true });
  return cleanup;
}

export function playTone(frequency = 520, seconds = 0.12) {
  if (!soundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  window.__kuixiangTone = { freq: frequency, peak: 0, state: ctx.state };

  const schedule = () => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);
    if (window.__kuixiangTone) window.__kuixiangTone.state = ctx.state;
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
    for (const delay of [30, 60, 90, 130]) window.setTimeout(sample, delay);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
    osc.onended = () => {
      sample();
      osc.disconnect();
      gain.disconnect();
      analyser.disconnect();
    };
  };

  if (ctx.state === 'running') {
    schedule();
  } else {
    // 手势里 resume 成功后再排音，避免音排在挂起的时钟上永远不响。
    void unlockAudioContext().then((unlocked) => {
      if (unlocked?.state === 'running') schedule();
      else if (window.__kuixiangTone) window.__kuixiangTone.state = ctx.state;
    });
  }
}
