import { useEffect, useState } from 'react';

function chime() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 494;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.03, ctx.currentTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 1.7);
  osc.onended = () => void ctx.close();
}

export function QuietBand() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [total, setTotal] = useState(0);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);
  useEffect(() => {
    if (total > 0 && left === 0) {
      if (!reduce) chime();
      setTotal(0);
    }
  }, [left, total, reduce]);
  const running = left > 0;
  const elapsed = total - left;
  const inhale = !reduce && running && elapsed % 8 < 4;
  function start(seconds: number) {
    setTotal(seconds);
    setLeft(seconds);
  }
  const label = !running ? '静止' : inhale ? '吸气' : '呼气';
  return (
    <section className="quiet" aria-labelledby="quiet-title">
      <div className={running && !reduce ? `breath ${inhale ? 'is-in' : 'is-out'}` : 'breath'} aria-hidden="true">
        <span>{label}</span>
      </div>
      <div>
        <h2 id="quiet-title" className="serif">给自己留一段安静时间</h2>
        <p>一分钟或三分钟。圆圈跟着呼吸变大变小，结束时有一声很轻的钟。不想听，或系统开了减少动态，就只计时。</p>
        <p className="quiet-count" aria-live="polite">{running ? `${left} 秒` : '未开始'}</p>
        <div className="row">
          <button className="btn gold" type="button" onClick={() => start(60)}>一分钟</button>
          <button className="btn line" type="button" onClick={() => start(180)}>三分钟</button>
          {running && <button className="btn line" type="button" onClick={() => { setLeft(0); setTotal(0); }}>停下</button>}
        </div>
      </div>
    </section>
  );
}
