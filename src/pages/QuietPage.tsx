import { useEffect, useRef, useState } from 'react';
import type { RouteId } from '../components/nav-data.ts';

const CYCLE = 14000;
const DURATIONS = [1, 3, 5, 10] as const;

type Status = 'idle' | 'run' | 'pause' | 'done';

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

export function QuietPage({ go }: { go: (id: RouteId) => void }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [minutes, setMinutes] = useState<(typeof DURATIONS)[number]>(3);
  const [status, setStatus] = useState<Status>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [bell, setBell] = useState(true);
  const [ambient, setAmbient] = useState(false);
  const acc = useRef(0);
  const stamp = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const drone = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  const cue = useRef<string>('吸气');
  const total = minutes * 60 * 1000;

  function context() {
    if (!audio.current) audio.current = new AudioContext();
    if (audio.current.state === 'suspended') void audio.current.resume();
    return audio.current;
  }

  function chime() {
    if (!bell || reduce) return;
    const ctx = context();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 494;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.6);
  }

  function setDrone(on: boolean) {
    if (on && !drone.current) {
      const ctx = context();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 110;
      gain.gain.value = 0.012;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      drone.current = { osc, gain };
    }
    if (!on && drone.current) {
      const ctx = audio.current;
      const node = drone.current;
      drone.current = null;
      if (ctx) node.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      window.setTimeout(() => node.osc.stop(), 320);
    }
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
        if (cue.current === '呼气' && next === '吸气') chime();
        cue.current = next;
        setElapsed(acc.current);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [status, total, bell, reduce]);

  useEffect(() => {
    if (status === 'done') {
      chime();
      setDrone(false);
    }
  }, [status]);

  useEffect(() => () => {
    drone.current?.osc.stop();
    void audio.current?.close();
  }, []);

  const phase = status === 'idle' || status === 'done' ? '准备' : cueOf(elapsed);
  const left = Math.max(0, total - elapsed);
  const ring = reduce || status !== 'run' ? 'is-still' : phase === '吸气' ? 'is-in' : phase === '屏息' ? 'is-hold' : 'is-out';

  function begin() {
    acc.current = 0;
    cue.current = '吸气';
    setElapsed(0);
    setStatus('run');
    if (ambient) setDrone(true);
  }

  return (
    <div className="zen">
      <header className="zen-intro">
        <h2 className="serif">给自己的心，做一次大扫除</h2>
        <p className="note">《庄子·人间世》有「心斋」之说。这里只借这个名字，做一段呼吸，不做法事。</p>
        <button className="btn line" type="button" onClick={() => go('desk')}>返回首页</button>
      </header>
      <aside className="panel">
        <h2 className="serif">什么是心斋</h2>
        <p>把耳朵里的事放下，跟着自己的呼吸坐一会儿。圆圈只提醒节奏，跟不上就按自己的来。</p>
      </aside>
      <button className="btn line zen-back" type="button" onClick={() => go('desk')}>返回首页</button>
      <div className={`zen-stage ${ring}`} aria-hidden="true">
        <i /><i /><i />
        <b>{phase}</b>
      </div>
      <p className="zen-clock" aria-live="polite">{status === 'idle' ? clock(total) : clock(left)}</p>
      <p className="zen-hint">
        {status === 'done' ? '这一段到这里。可以先停一会儿，再回到原来的事。' : '吸气四拍，停四拍，呼气六拍。'}
      </p>
      <div className="zen-durs" role="group" aria-label="时长">
        {DURATIONS.map((item) => (
          <button
            key={item}
            type="button"
            className={`btn ${minutes === item ? 'gold' : 'line'}`}
            disabled={status === 'run' || status === 'pause'}
            onClick={() => setMinutes(item)}
          >
            {item} 分钟
          </button>
        ))}
      </div>
      <div className="zen-toggles">
        <button type="button" className={`btn line ${bell ? 'on' : ''}`} aria-pressed={bell} onClick={() => setBell((value) => !value)}>
          {bell ? '钟声开' : '钟声关'}
        </button>
        <button
          type="button"
          className={`btn line ${ambient ? 'on' : ''}`}
          aria-pressed={ambient}
          onClick={() => {
            const next = !ambient;
            setAmbient(next);
            if (status === 'run') setDrone(next);
          }}
        >
          {ambient ? '环境音开' : '环境音关'}
        </button>
      </div>
      <div className="zen-actions">
        {status !== 'run' && status !== 'pause' && <button className="btn gold" type="button" onClick={begin}>开始</button>}
        {status === 'run' && <button className="btn line" type="button" onClick={() => { setStatus('pause'); setDrone(false); }}>暂停</button>}
        {status === 'pause' && <button className="btn gold" type="button" onClick={() => { setStatus('run'); if (ambient) setDrone(true); }}>继续</button>}
        {(status === 'run' || status === 'pause') && <button className="btn line" type="button" onClick={() => setStatus('done')}>结束</button>}
      </div>
      <ol className="zen-guide">
        <li><b>坐姿</b>坐下，脚踩实。背不必挺得很直，肩膀松开。</li>
        <li><b>呼吸</b>用鼻子。吸气四拍，停四拍，呼气六拍。圆圈只是提醒，跟不上就按自己的节奏。</li>
        <li><b>心愿</b>不必想盘。若想起谁，让那一句停在呼气里就好。</li>
      </ol>
      <p className="closing serif">看完可以先合上。不必立刻做决定。</p>
    </div>
  );
}
