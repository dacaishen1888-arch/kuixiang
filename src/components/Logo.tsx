import { useId } from 'react';

const TRIGRAMS: Array<[number, number, number]> = [
  [1, 1, 1],
  [1, 1, 0],
  [1, 0, 1],
  [1, 0, 0],
  [0, 1, 1],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0, 0],
];

function polar(angle: number, radius: number): [number, number] {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [64 + Math.cos(rad) * radius, 64 + Math.sin(rad) * radius];
}

export function LogoMark({ size = 64, spin = false }: { size?: number; spin?: boolean }) {
  const raw = useId().replace(/:/g, '');
  const gold = `kx-gold-${raw}`;
  const glow = `kx-glow-${raw}`;
  return (
    <svg
      className={spin ? 'logo-mark is-spin' : 'logo-mark'}
      width={size}
      height={size}
      viewBox="0 0 128 128"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gold} x1="16" y1="8" x2="112" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f6e7c1" />
          <stop offset="0.42" stopColor="#e3c98d" />
          <stop offset="0.72" stopColor="#c9a464" />
          <stop offset="1" stopColor="#8d6b34" />
        </linearGradient>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#e3c98d" stopOpacity="0.28" />
          <stop offset="1" stopColor="#e3c98d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="64" cy="64" r="60" fill={`url(#${glow})`} />
      <g className="logo-spin" stroke={`url(#${gold})`} fill="none">
        <circle cx="64" cy="64" r="58" strokeWidth="0.8" />
        <circle cx="64" cy="64" r="52.5" strokeWidth="0.45" />
        {Array.from({ length: 72 }, (_, index) => {
          const major = index % 6 === 0;
          const mid = index % 3 === 0;
          const [x1, y1] = polar(index * 5, major ? 48.5 : mid ? 50.2 : 51.4);
          const [x2, y2] = polar(index * 5, 57.2);
          return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={major ? 1.15 : 0.45} />;
        })}
        {TRIGRAMS.map((bits, index) => {
          const angle = index * 45;
          const [x, y] = polar(angle, 44);
          return (
            <g key={angle} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle})`} strokeWidth="0.7">
              {bits.map((bit, line) => {
                const dy = (line - 1) * 2.15;
                if (bit === 1) return <line key={line} x1="-3.1" x2="3.1" y1={dy} y2={dy} />;
                return (
                  <g key={line}>
                    <line x1="-3.1" x2="-0.55" y1={dy} y2={dy} />
                    <line x1="0.55" x2="3.1" y1={dy} y2={dy} />
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
      <g stroke={`url(#${gold})`} fill="none">
        <circle cx="64" cy="64" r="34" strokeWidth="0.7" />
        <circle cx="64" cy="64" r="27" strokeWidth="0.4" />
        {[[46, 30], [53, 27], [60, 32], [55, 38], [66, 34], [74, 28], [82, 24]].map(([x, y], index) => (
          <circle key={index} cx={x} cy={y} r={index === 3 ? 1.15 : 0.85} fill="#e3c98d" stroke="none" />
        ))}
        <circle cx="64" cy="64" r="16" strokeWidth="0.8" />
        <path d="M64 49.2a6.8 6.8 0 0 1 0 13.6 6.8 6.8 0 0 0 0 13.6 14.8 14.8 0 0 1 0-27.2z" fill={`url(#${gold})`} stroke="none" opacity="0.92" />
        <circle cx="64" cy="56" r="1.5" fill="#10201b" stroke="none" />
        <circle cx="64" cy="72" r="1.5" fill="#f4efe4" stroke="none" />
        <circle cx="64" cy="64" r="2.1" fill="#c45c48" stroke="none" />
      </g>
    </svg>
  );
}

export function BrandCaption({ kicker, detail }: { kicker: string; detail: string }) {
  return (
    <div className="caption">
      <LogoMark size={22} />
      <b className="serif">揆象</b>
      <span>{kicker}</span>
      <span>{detail}</span>
    </div>
  );
}
