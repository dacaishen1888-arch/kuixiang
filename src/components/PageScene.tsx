
const PHOTO: Record<string, string> = {
  desk: '/scenes/lantern.webp',
  lantern: '/scenes/lantern.webp',
  bazi: '/scenes/mountains.webp',
  dreams: '/scenes/mountains.webp',
  quiet: '/scenes/mountains.webp',
  astro: '/scenes/stars.webp',
  tarot: '/scenes/stars.webp',
  liuyao: '/scenes/stars.webp',
  meihua: '/scenes/stars.webp',
  qimen: '/scenes/stars.webp',
  liuren: '/scenes/stars.webp',
  xiaoliuren: '/scenes/stars.webp',
  lenormand: '/scenes/stars.webp',
  shushu: '/scenes/stars.webp',
};

export function SceneSlot({ id }: { id: string }) {
  const src = PHOTO[id];
  return (
    <div className={`scene-slot scene-${id}`}>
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
  if (id === 'lantern' || id === 'desk') {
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
  if (id === 'dreams' || id === 'quiet') {
    return (
      <>
        <circle cx="220" cy="84" r="34" fill="none" stroke="#f0dca0" strokeWidth="1.5" />
        <path d="M226 64a26 26 0 1 0 20 38 20 20 0 1 1-20-38z" fill="#0f0a14" stroke="#d4b06a" />
        <path d="M40 168c36-28 70-8 108-22 34-12 70 6 120-10" fill="none" stroke="rgba(240,220,160,.55)" strokeWidth="1.5" />
        <path d="M60 196c40-18 90-6 140-16" fill="none" stroke="rgba(127,154,144,.6)" />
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
    return (
      <>
        <circle cx="180" cy="140" r="84" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="140" r="54" fill="none" stroke="rgba(240,220,160,.5)" />
        <path d="M120 90l8 16h16l-12 10 4 16-16-10-16 10 4-16-12-10h16z" fill="none" stroke="#f0dca0" />
        <circle cx="230" cy="170" r="4" fill="#f0dca0" />
        <circle cx="150" cy="180" r="3" fill="#d4b06a" />
      </>
    );
  }
  if (id === 'liuyao' || id === 'qimen' || id === 'meihua' || id === 'shushu' || id === 'liuren' || id === 'xiaoliuren') {
    return (
      <>
        <circle cx="168" cy="150" r="16" fill="none" stroke="#d4b06a" />
        <circle cx="214" cy="150" r="16" fill="none" stroke="#d4b06a" />
        <circle cx="190" cy="118" r="16" fill="none" stroke="#c0392b" />
        <path d="M150 190h80M160 206h60M170 222h40" stroke="#d4b06a" />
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
        <circle cx="180" cy="140" r="88" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="140" r="64" fill="none" stroke="#8a6a30" />
        <circle cx="180" cy="140" r="36" fill="none" stroke="#f0dca0" />
        <path d="M180 58l8 70-8 10-8-10z" fill="#c0392b" />
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1="180" y1="140" x2={180 + Math.sin(i * 0.785) * 88} y2={140 - Math.cos(i * 0.785) * 88} stroke="rgba(212,176,106,.45)" />
        ))}
      </>
    );
  }
  if (id === 'almanac') {
    return <rect x="110" y="60" width="140" height="160" rx="8" fill="none" stroke="#d4b06a" />;
  }
  if (id === 'palm') {
    return <path d="M160 200c0-40 8-70 20-90 6-20 8-40 4-52M184 70c6 16 8 36 6 54M200 84c4 16 4 36 0 54M216 104c2 14 0 32-6 48" fill="none" stroke="#d4b06a" strokeWidth="1.5" />;
  }
  return <circle cx="180" cy="140" r="46" fill="none" stroke="#d4b06a" />;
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
