import { MOUNTAINS, type Mountain } from '../lib/fengshui.ts';

function point(cx: number, cy: number, radius: number, bearing: number): [number, number] {
  const rad = (bearing * Math.PI) / 180;
  return [cx + radius * Math.sin(rad), cy - radius * Math.cos(rad)];
}

function sector(cx: number, cy: number, outer: number, inner: number, bearing: number) {
  const start = bearing - 7.5;
  const end = bearing + 7.5;
  const [x0, y0] = point(cx, cy, outer, start);
  const [x1, y1] = point(cx, cy, outer, end);
  const [ix0, iy0] = point(cx, cy, inner, start);
  const [ix1, iy1] = point(cx, cy, inner, end);
  return `M ${ix0} ${iy0} L ${x0} ${y0} A ${outer} ${outer} 0 0 1 ${x1} ${y1} L ${ix1} ${iy1} A ${inner} ${inner} 0 0 0 ${ix0} ${iy0} Z`;
}

export function Compass({ mountain, onChange }: { mountain: string; onChange: (name: string) => void }) {
  const size = 420;
  const c = size / 2;
  const selected = MOUNTAINS.find((item) => item.name === mountain) ?? MOUNTAINS[0];
  const facing = MOUNTAINS[(MOUNTAINS.indexOf(selected) + 12) % 24];
  const [nx, ny] = point(c, c, 150, facing.bearing);
  const [sx, sy] = point(c, c, 78, selected.bearing);

  return (
    <div className="compass-wrap">
      <svg width="100%" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="二十四山罗盘">
        <defs>
          <radialGradient id="compass-metal" cx="36%" cy="30%">
            <stop offset="0" stopColor="#6a5844" />
            <stop offset="0.55" stopColor="#241c18" />
            <stop offset="1" stopColor="#100c10" />
          </radialGradient>
        </defs>
        <circle cx={c} cy={c} r="204" fill="url(#compass-metal)" stroke="#d4b06a" strokeWidth="3" />
        <circle cx={c} cy={c} r="198" fill="none" stroke="#8a6a30" />
        <circle cx={c} cy={c} r="156" fill="none" stroke="rgba(214,186,146,.45)" />
        <circle cx={c} cy={c} r="108" fill="none" stroke="rgba(95,154,144,.65)" />
        {Array.from({ length: 24 }, (_, index) => {
          const [x0, y0] = point(c, c, 150, index * 15);
          const [x1, y1] = point(c, c, index % 2 ? 146 : 142, index * 15);
          return <line key={index} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#d4b06a" strokeWidth="0.6" />;
        })}
        {MOUNTAINS.map((item) => {
          const [x, y] = point(c, c, 176, item.bearing);
          const on = item.name === selected.name;
          return (
            <g key={item.name} onClick={() => onChange(item.name)} style={{ cursor: 'pointer' }}>
              <path d={sector(c, c, 198, 156, item.bearing)} fill={on ? 'rgba(196,73,44,.28)' : 'transparent'} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill={on ? '#f4efe6' : '#c4a46a'} fontSize="15" fontFamily="KX Serif, serif">
                {item.name}
              </text>
            </g>
          );
        })}
        {['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'].map((name, index) => {
          const [x, y] = point(c, c, 132, index * 45);
          return <text key={name} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="#9a8f82" fontSize="13">{name}</text>;
        })}
        <line x1={c} y1={c} x2={nx} y2={ny} stroke="#c4492c" strokeWidth="2" />
        <line x1={c} y1={c} x2={sx} y2={sy} stroke="#e6d3a8" strokeWidth="2" />
        <circle cx={c} cy={c} r="46" fill="#1a1612" stroke="#c4a46a" />
        <text x={c} y={c - 8} textAnchor="middle" fill="#f4efe6" fontSize="14" fontFamily="KX Serif, serif">坐{selected.name}</text>
        <text x={c} y={c + 14} textAnchor="middle" fill="#d4654a" fontSize="14" fontFamily="KX Serif, serif">向{facing.name}</text>
      </svg>
      <p className="note">点外圈山名。红针为向，浅针为坐。每山 15°。</p>
    </div>
  );
}

export function mountainOf(name: string): Mountain {
  return MOUNTAINS.find((item) => item.name === name) ?? MOUNTAINS[0];
}
