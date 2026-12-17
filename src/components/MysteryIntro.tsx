import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './mystery-intro.css';

/* 隐藏页入场：窥探命运=暗幕仪式，观象入微=清透观星。约 1.9s，点按跳过。 */
const DUST = Array.from({ length: 42 }, (_, i) => {
  const a = (i / 42) * Math.PI * 2 + (i % 5) * 0.37;
  const r = 34 + ((i * 53) % 46);
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r * 0.72,
    s: 1.5 + (i % 4),
    d: (i % 9) * 0.09,
  };
});
const STARS: Array<[number, number]> = [
  [12, 68], [24, 44], [38, 56], [47, 30], [61, 42], [72, 24], [84, 38], [90, 60], [66, 66], [30, 76],
];

export function MysteryIntro({ variant }: { variant: 'destiny' | 'xiangwei' }) {
  const [gone, setGone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setGone(true);
      return;
    }
    const t1 = window.setTimeout(() => setLeaving(true), 1550);
    const t2 = window.setTimeout(() => setGone(true), 2000);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, []);
  if (gone) return null;
  const skip = () => { setLeaving(true); window.setTimeout(() => setGone(true), 260); };
  const title = variant === 'destiny' ? '窥探命运' : '观象入微';
  return createPortal(
    <div
      className={`mystery-intro is-${variant}${leaving ? ' is-leaving' : ''}`}
      role="presentation"
      aria-hidden="true"
      onClick={skip}
      onTouchStart={skip}
    >
      {variant === 'destiny' ? (
        <>
          <i className="mi-curtain mi-curtain-l" />
          <i className="mi-curtain mi-curtain-r" />
          <i className="mi-seam" />
          <div className="mi-dust">
            {DUST.map((p, i) => (
              <i
                key={i}
                style={{
                  width: p.s, height: p.s,
                  ['--dx' as string]: `${p.x}vmin`,
                  ['--dy' as string]: `${p.y}vmin`,
                  animationDelay: `${p.d}s`,
                }}
              />
            ))}
          </div>
          <div className="mi-core" />
        </>
      ) : (
        <>
          <div className="mi-moon"><i /></div>
          <svg className="mi-constellation" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={STARS.slice(0, 8).map(([x, y]) => `${x},${y}`).join(' ')} />
            <polyline points={`${STARS[4][0]},${STARS[4][1]} ${STARS[8][0]},${STARS[8][1]} ${STARS[9][0]},${STARS[9][1]} ${STARS[0][0]},${STARS[0][1]}`} />
          </svg>
          {STARS.map(([x, y], i) => (
            <i key={i} className="mi-star-dot" style={{ left: `${x}%`, top: `${y}%`, width: i % 3 === 0 ? 5 : 3, height: i % 3 === 0 ? 5 : 3, animationDelay: `${0.15 + i * 0.13}s` }} />
          ))}
        </>
      )}
      <div className="mi-title">
        {[...title].map((ch, i) => (
          <span key={i} style={{ animationDelay: `${0.35 + i * 0.17}s` }}>{ch}</span>
        ))}
      </div>
      <div className="mi-sub">{variant === 'destiny' ? 'DESTINY · 三盘合看一生' : 'XIANGWEI · 今日天象细察'}</div>
      <div className="mi-skip">轻触跳过</div>
    </div>,
    document.body,
  );
}
