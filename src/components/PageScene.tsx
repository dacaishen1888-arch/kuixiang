
const PHOTO: Record<string, string> = {
  desk: '/scenes/celestial.webp',
  lantern: '/scenes/lantern.webp',
  bazi: '/scenes/mountains.webp',
};

export function SceneSlot({ id }: { id: string }) {
  const src = PHOTO[id];
  return (
    <div className={`scene-slot scene-${id}`} data-hero={id}>
      {src && (
        <picture>
          <img alt="" src={src} />
        </picture>
      )}
      <div className="scene-draw" aria-hidden="true">
        <SceneArt id={id} />
      </div>
    </div>
  );
}

function SceneArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 360 280" className="scene-art">
      <g className="layer-far">
        <path d="M0 210 C60 170 90 190 140 160 C190 130 220 170 280 150 C320 136 340 150 360 140 L360 280 L0 280 Z" fill="rgba(240,220,160,.08)" />
        <path d="M0 230 C80 200 120 220 180 190 C240 160 290 200 360 176 L360 280 L0 280 Z" fill="rgba(127,154,144,.08)" />
      </g>
      <g className="layer-mid">{motif(id)}</g>
      <g className="layer-near">
        <path d="M20 70c30-18 46-18 70 0-24 8-46 8-70 0zM250 48c28-16 42-16 64 0-22 8-42 8-64 0z" fill="rgba(240,220,160,.16)" />
      </g>
    </svg>
  );
}

function motif(id: string) {
  if (id === 'lantern') {
    return (
      <>
        <Lantern x={120} y={70} />
        <Lantern x={188} y={96} />
        <Lantern x={250} y={64} />
      </>
    );
  }
  if (id === 'lots') {
    return (
      <>
        <ellipse cx="180" cy="220" rx="70" ry="14" fill="rgba(212,176,106,.25)" />
        <rect x="158" y="48" width="5" height="70" fill="#f0dca0" transform="rotate(-8 160 80)" />
        <rect x="176" y="36" width="5" height="82" fill="#f6efe2" />
        <rect x="194" y="50" width="5" height="68" fill="#d4b06a" transform="rotate(8 196 80)" />
        <path d="M132 100h96l-10 96c-8 22-68 22-76 0z" fill="#6a3a22" stroke="#f0dca0" strokeWidth="2" />
        <path d="M148 128h64M154 168h52" stroke="#d4b06a" strokeWidth="3" />
        <ellipse cx="180" cy="100" rx="48" ry="12" fill="#3a2014" stroke="#f0dca0" />
      </>
    );
  }
  if (id === 'bazi') {
    return (
      <>
        <circle cx="180" cy="140" r="86" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="140" r="58" fill="none" stroke="rgba(240,220,160,.55)" />
        <circle cx="180" cy="140" r="28" fill="none" stroke="#8a6a30" />
        {['甲', '子', '丙', '午'].map((glyph, index) => (
          <text key={glyph} x={180 + Math.cos(index * 1.57 - 1.2) * 72} y={146 + Math.sin(index * 1.57 - 1.2) * 72} textAnchor="middle" fill="#f0dca0" fontSize="18">{glyph}</text>
        ))}
      </>
    );
  }
  if (id === 'dreams') {
    return (
      <>
        <circle cx="250" cy="70" r="28" fill="rgba(214,220,236,.35)" />
        <path d="M20 150c40-24 70-8 110-20 36-10 60 8 100-6 28-10 50 4 90-8v80H20z" fill="rgba(150,160,190,.18)" />
        <path d="M10 176c50-16 90 6 140-8 40-12 70 8 120-4" fill="none" stroke="rgba(220,226,240,.45)" />
        <path d="M30 198c46-10 80 8 130-6 36-10 70 6 110-2" fill="none" stroke="rgba(180,188,210,.3)" />
      </>
    );
  }
  if (id === 'quiet') {
    return (
      <>
        <circle cx="250" cy="64" r="18" fill="none" stroke="#dce7e6" />
        <ellipse cx="180" cy="190" rx="120" ry="22" fill="none" stroke="rgba(127,150,148,.7)" />
        <ellipse cx="180" cy="190" rx="78" ry="12" fill="none" stroke="rgba(220,231,230,.45)" />
        <path d="M70 190h220" stroke="rgba(220,231,230,.25)" />
      </>
    );
  }
  if (id === 'kline') {
    return (
      <>
        <circle cx="180" cy="130" r="72" fill="none" stroke="#d4b06a" />
        <path d="M140 150c16-28 28-8 40-20 14-14 22 10 40-16" fill="none" stroke="#c0392b" strokeWidth="2" />
        <path d="M130 170h100" stroke="#f0dca0" />
      </>
    );
  }
  if (id === 'match') {
    return (
      <>
        <path d="M110 190 C130 70 230 70 250 190" fill="none" stroke="#c0392b" strokeWidth="1.6" />
        <ellipse cx="124" cy="118" rx="22" ry="16" fill="none" stroke="#d4b06a" />
        <ellipse cx="236" cy="118" rx="22" ry="16" fill="none" stroke="#d4b06a" />
        <path d="M112 118c8 10 16 10 24 0M224 118c8 10 16 10 24 0" fill="none" stroke="#f0dca0" />
      </>
    );
  }
  if (id === 'tarot') {
    return (
      <>
        <rect x="78" y="78" width="52" height="78" rx="4" fill="#1a1020" stroke="#d4b06a" transform="rotate(-8 104 117)" />
        <rect x="150" y="64" width="52" height="78" rx="4" fill="#1a1020" stroke="#f0dca0" />
        <rect x="220" y="78" width="52" height="78" rx="4" fill="#1a1020" stroke="#d4b06a" transform="rotate(8 246 117)" />
        <path d="M176 92l3 7h7l-6 4 2 7-6-4-6 4 2-7-6-4h7z" fill="none" stroke="#f0dca0" />
      </>
    );
  }
  if (id === 'astro') {
    const stars = [[90, 80], [130, 60], [170, 96], [210, 70], [250, 110], [200, 150]];
    return (
      <>
        <polyline points={stars.map((point) => point.join(',')).join(' ')} fill="none" stroke="#9ec4e0" strokeWidth="1.2" />
        {stars.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" fill="#d5e6f6" />)}
      </>
    );
  }
  if (id === 'liuyao') {
    return (
      <>
        <circle cx="150" cy="130" r="22" fill="#c4a15a" stroke="#f3e2bc" />
        <circle cx="210" cy="130" r="22" fill="#8a6844" stroke="#f3e2bc" />
        <circle cx="180" cy="176" r="22" fill="#c4a15a" stroke="#f3e2bc" />
        <rect x="142" y="122" width="16" height="16" fill="#1a1020" />
      </>
    );
  }
  if (id === 'qimen') return <path d="M120 80h120v120H120z M160 80v120 M200 80v120 M120 120h120 M120 160h120" fill="none" stroke="#c4b0e0" />;
  if (id === 'meihua') return <path d="M180 70c20 20 20 40 0 60-20-20-20-40 0-60z M150 120c20 10 40 10 60 0" fill="none" stroke="#d4b06a" strokeWidth="1.6" />;
  if (id === 'liuren') return <path d="M120 90h140 M120 130h140 M120 170h140 M150 70v140 M210 70v140" fill="none" stroke="#b7a8d8" />;
  if (id === 'xiaoliuren') return <path d="M140 80h80v80h-80z M140 120h80 M180 80v80" fill="none" stroke="#e3daf2" />;
  if (id === 'shushu') {
    return (
      <>
        <circle cx="180" cy="140" r="70" fill="none" stroke="#8a74b0" />
        <circle cx="180" cy="140" r="36" fill="none" stroke="#e3daf2" />
      </>
    );
  }
  if (id === 'naming') {
    return (
      <>
        <path d="M70 48h150c8 40 8 90 0 150H70c8-60 8-110 0-150z" fill="none" stroke="#d4b06a" />
        <path d="M96 90h100M96 114h80M96 138h90" stroke="rgba(240,220,160,.55)" />
        <path d="M250 210c28-36 36-80 8-120" fill="none" stroke="#8a6a30" strokeWidth="4" strokeLinecap="round" />
      </>
    );
  }
  if (id === 'fengshui') {
    return (
      <>
        <path d="M0 168 C50 120 90 140 140 96 C180 64 220 110 280 78 C320 58 340 80 360 70 L360 220 L0 220 Z" fill="rgba(90,120,110,.28)" />
        <path d="M0 190 C70 150 130 170 200 140 C260 116 300 150 360 128 L360 240 L0 240 Z" fill="rgba(40,70,62,.4)" />
        <circle cx="180" cy="150" r="72" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="150" r="48" fill="none" stroke="#8a6a30" />
        <circle cx="180" cy="150" r="22" fill="rgba(212,176,106,.16)" stroke="#f0dca0" />
        <path d="M180 86l6 52-6 8-6-8z" fill="#c0392b" />
      </>
    );
  }
  if (id === 'almanac') {
    return <rect x="110" y="60" width="140" height="160" rx="8" fill="none" stroke="#d4b06a" />;
  }
  if (id === 'palm') {
    return <path d="M160 200c0-40 8-70 20-90 6-20 8-40 4-52M184 70c6 16 8 36 6 54M200 84c4 16 4 36 0 54M216 104c2 14 0 32-6 48" fill="none" stroke="#d4b06a" strokeWidth="1.5" />;
  }
  const hue = [...id].reduce((sum, char) => (sum * 33 + char.charCodeAt(0)) % 360, 0);
  return (
    <>
      <circle cx="180" cy="140" r={40 + (hue % 24)} fill="none" stroke={`hsl(${hue} 28% 62%)`} />
      <path d={`M80 ${200 - (hue % 40)} C140 ${120 + (hue % 30)} 220 ${160 - (hue % 20)} 300 ${140 + (hue % 30)}`} fill="none" stroke={`hsl(${(hue + 40) % 360} 24% 70%)`} />
    </>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M18 0v16" stroke="#8a6a30" />
      <path d="M4 16h28c2 28-2 48-14 62C6 64 2 44 4 16z" fill="rgba(192,57,43,.35)" stroke="#d4b06a" />
      <path d="M18 78v16" stroke="#f0dca0" />
    </g>
  );
}
