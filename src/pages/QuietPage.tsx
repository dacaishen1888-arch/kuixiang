import { useEffect, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { getAudioContext, unlockAudioContext } from '../lib/sound.ts';
import './quiet.css';

const CYCLE = 14000;
const DURATIONS = [1, 3, 5, 10] as const;
const STEPS = [
  ['安坐', '先把脚踩实，肩松开。身子只要稳，不必摆成一个固定的样子。'],
  ['收意', '这一小段只守着呼吸。要办的事，等计时结束再想。'],
  ['听息', '听气息进来、出去。念头响了，不必把它按住。'],
  ['任气', '呼吸自己走就好。不必拉长，也不必数得很齐。'],
  ['留白', '坐席仍是空的。结束以后，先停一下再起身。'],
] as const;
const PARTIALS = [220, 329.63, 440, 554.37, 659.25];
const PARTIAL_GAIN = [0.34, 0.2, 0.12, 0.07, 0.04];

type Bed = {
  src: AudioBufferSourceNode;
  gain: GainNode;
  lfo: OscillatorNode;
};

type Rig = {
  ctx: AudioContext;
  master: GainNode;
  analyser: AnalyserNode;
  bed: Bed | null;
};

function strike(rig: Rig) {
  const when = rig.ctx.currentTime;
  PARTIALS.forEach((freq, index) => {
    const osc = rig.ctx.createOscillator();
    const gain = rig.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(PARTIAL_GAIN[index], when + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 2.2 + index * 0.12);
    osc.connect(gain);
    gain.connect(rig.master);
    osc.start(when);
    osc.stop(when + 2.6);
  });
}

function startBed(rig: Rig) {
  if (rig.bed) return;
  const { ctx } = rig;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = brown * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.45, ctx.currentTime + 0.45);
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(rig.master);
  src.start();
  lfo.start();
  rig.bed = { src, gain, lfo };
}

function stopBed(rig: Rig | null) {
  if (!rig?.bed) return;
  const { ctx } = rig;
  const bed = rig.bed;
  rig.bed = null;
  const now = ctx.currentTime;
  bed.gain.gain.cancelScheduledValues(now);
  bed.gain.gain.setValueAtTime(Math.max(bed.gain.gain.value, 0.0001), now);
  bed.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  window.setTimeout(() => {
    try { bed.src.stop(); bed.lfo.stop(); } catch { /* 已经停了 */ }
  }, 460);
}

type Status = 'idle' | 'run' | 'pause' | 'done';

declare global {
  interface Window {
    __kuixiangQuiet?: { state: () => string; level: () => number };
  }
}

function cueOf(ms: number): '吸气' | '屏息' | '呼气' {
  const t = ms % CYCLE;
  if (t < 4000) return '吸气';
  if (t < 8000) return '屏息';
  return '呼气';
}

function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function QuietPage() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [minutes, setMinutes] = useState<(typeof DURATIONS)[number]>(3);
  const [status, setStatus] = useState<Status>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [bell, setBell] = useState(true);
  const [ambient, setAmbient] = useState(false);
  const [volume, setVolume] = useState(0.25);
  const acc = useRef(0);
  const stamp = useRef(0);
  const rigRef = useRef<Rig | null>(null);
  const bellRef = useRef(true);
  const ambientRef = useRef(false);
  const cue = useRef<string>('吸气');
  bellRef.current = bell;
  ambientRef.current = ambient;
  const total = minutes * 60 * 1000;

  async function ensure(): Promise<Rig> {
    if (!rigRef.current) {
      const ctx = getAudioContext();
      if (!ctx) throw new Error('当前浏览器不支持 Web Audio');
      const master = ctx.createGain();
      master.gain.value = volume;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      master.connect(analyser);
      analyser.connect(ctx.destination);
      rigRef.current = { ctx, master, analyser, bed: null };
      window.__kuixiangQuiet = {
        state: () => rigRef.current?.ctx.state ?? 'closed',
        level: () => {
          const analyserNode = rigRef.current?.analyser;
          if (!analyserNode) return 0;
          const buf = new Float32Array(analyserNode.fftSize);
          analyserNode.getFloatTimeDomainData(buf);
          let peak = 0;
          for (const sample of buf) peak = Math.max(peak, Math.abs(sample));
          return peak;
        },
      };
    }
    const rig = rigRef.current;
    rig.master.gain.value = volume;
    if (rig.ctx.state !== 'running') await unlockAudioContext();
    return rig;
  }

  useEffect(() => {
    if (status !== 'run') return;
    stamp.current = performance.now();
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      acc.current += now - stamp.current;
      stamp.current = now;
      if (acc.current >= total) {
        acc.current = total;
        setElapsed(total);
        setStatus('done');
        return;
      }
      if (now - last > 200) {
        last = now;
        const next = cueOf(acc.current);
        if (next !== cue.current) {
          cue.current = next;
          if (bellRef.current && rigRef.current) strike(rigRef.current);
        }
        setElapsed(acc.current);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, total]);

  useEffect(() => {
    if (status !== 'done') return;
    const rig = rigRef.current;
    if (!rig) return;
    if (bellRef.current) strike(rig);
    stopBed(rig);
  }, [status]);

  useEffect(() => {
    if (rigRef.current) rigRef.current.master.gain.value = volume;
  }, [volume]);

  useEffect(() => () => {
    const rig = rigRef.current;
    stopBed(rig);
    // ctx 是全站单例，离开心斋只停环境音，不关闭共享上下文。
    rigRef.current = null;
    delete window.__kuixiangQuiet;
  }, []);

  const phase = status === 'idle' || status === 'done' ? '准备' : cueOf(elapsed);
  const stepOn = status === 'done' ? 4 : status === 'idle' ? 0 : Math.min(4, Math.floor((elapsed / Math.max(total, 1)) * 5));
  const left = Math.max(0, total - elapsed);
  const ring = reduce || status !== 'run' ? 'is-still' : phase === '吸气' ? 'is-in' : phase === '屏息' ? 'is-hold' : 'is-out';

  async function begin() {
    const rig = await ensure();
    acc.current = 0;
    cue.current = '吸气';
    setElapsed(0);
    setStatus('run');
    if (bellRef.current) strike(rig);
    if (ambientRef.current) startBed(rig);
  }

  async function toggleBell() {
    const next = !bell;
    setBell(next);
    if (next) {
      const rig = await ensure();
      strike(rig);
    }
  }

  async function toggleAmbient() {
    const next = !ambient;
    setAmbient(next);
    ambientRef.current = next;
    // 明确点开就立即出声（含未开始/暂停时试听），点关立即停。
    const rig = await ensure();
    if (next) startBed(rig);
    else stopBed(rig);
  }

  async function resumeSession() {
    setStatus('run');
    const rig = await ensure();
    if (ambientRef.current) startBed(rig);
  }

  return (
    <div className="pg-quiet">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>心斋</b></div><div className="tt"><h1>心斋</h1><SealMark char="斋" /></div><div className="sub">跟着圆圈吸气、停住、呼气</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel quiet-main">
          <div className="ptitle"><h2>心斋 · 静心呼吸</h2></div>
          <div className="quiet-timer">
            <div className="br0"><div className="br1"><div className="br2">
              <div className={`zen-stage ${ring}`} aria-hidden="true"><i /><i /><i /></div>
              <div className="quiet-phase">{phase}</div><div className="quiet-clock">{status === 'idle' ? clock(total) : clock(left)}</div>
            </div></div></div>
            <p className="quiet-hint" aria-live="polite">{status === 'done' ? '这一段到这里。可以先停一会儿，再回到原来的事。' : '吸气四拍，停四拍，呼气六拍。'}</p>
            <div className="pills zen-durs" role="group" aria-label="时长">
              {DURATIONS.map((item) => <button key={item} type="button" className={`pill ${minutes === item ? 'on' : ''}`} disabled={status === 'run' || status === 'pause'} onClick={() => setMinutes(item)}>{item} 分钟</button>)}
            </div>
            <div className="quiet-controls">
              <button type="button" className="sw" aria-pressed={bell} onClick={() => void toggleBell()}><i className={bell ? 'on' : ''} />钟声</button>
              <button type="button" className="sw" aria-pressed={ambient} onClick={() => void toggleAmbient()}><i className={ambient ? 'on' : ''} />环境音</button>
              <label className="rng">音量 {Math.round(volume * 100)}%<input type="range" min={0} max={1} step={0.01} value={volume} aria-label="音量" onChange={(event) => setVolume(Number(event.target.value))} /></label>
            </div>
            <div className="quiet-actions">
              {status !== 'run' && status !== 'pause' && <button className="btn gold" type="button" onClick={() => void begin()}>开始</button>}
              {status === 'run' && <button className="btn line" type="button" onClick={() => { setStatus('pause'); stopBed(rigRef.current); }}>暂停</button>}
              {status === 'pause' && <button className="btn gold" type="button" onClick={() => void resumeSession()}>继续</button>}
              {(status === 'run' || status === 'pause') && <button className="btn line" type="button" onClick={() => setStatus('done')}>结束</button>}
            </div>
            <p className="note quiet-caption">心斋借名于《庄子·人间世》。圆圈只提示节奏，跟不上时按自己的呼吸来。</p>
          </div>
        </section>
        <div className="row quiet-lower">
          <section className="panel c2 quiet-steps" aria-label="心斋五步">
            <div className="ptitle"><h2>心斋五步</h2></div>
            {STEPS.map(([title, line], index) => <div key={title} className={`quiet-step${index === stepOn ? ' is-on' : index < stepOn ? ' is-past' : ''}`}><span className="num">{index + 1}</span><div><div className="hd">{title}</div><p>{line}</p></div></div>)}
          </section>
          <aside className="panel c1 quiet-remind"><div className="ptitle"><h2>练习提醒</h2></div><p>坐下来是为了把肩松开，不是为了把自己逼成一片静。念头来了就由它去，不必追，也不必赶。圆圈只是节拍，跟不上就按自己的呼吸来。</p></aside>
        </div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地计时 · 不记录命例</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
