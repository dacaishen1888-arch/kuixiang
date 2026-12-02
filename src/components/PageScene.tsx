import { useState } from 'react';

export function SceneSlot({ id }: { id: string }) {
  const [photo, setPhoto] = useState(false);
  return (
    <div className={`scene-slot scene-${id}`}>
      <picture>
        <source srcSet={`/scenes/${id}.webp`} type="image/webp" />
        <img
          alt=""
          src={`/scenes/${id}.svg`}
          onLoad={(event) => {
            if (event.currentTarget.naturalWidth > 8) setPhoto(true);
          }}
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
          className={photo ? 'is-ready' : ''}
        />
      </picture>
      <div className={photo ? 'scene-draw is-hidden' : 'scene-draw'} aria-hidden="true">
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
        <path d="M150 70h60l-8 120c-4 18-40 18-44 0z" fill="#5c3318" stroke="#d4b06a" />
        <path d="M168 48h24v28h-24z" fill="#c0392b" />
        <path d="M196 40v150" stroke="#f0dca0" strokeWidth="1.5" />
      </>
    );
  }
  if (id === 'bazi') {
    return (
      <>
        <circle cx="180" cy="140" r="78" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="140" r="48" fill="none" stroke="rgba(240,220,160,.45)" />
        {['甲', '乙', '丙', '丁'].map((glyph, index) => (
          <text key={glyph} x={180 + Math.cos(index * 1.57) * 62} y={146 + Math.sin(index * 1.57) * 62} textAnchor="middle" fill="#f0dca0" fontSize="16">{glyph}</text>
        ))}
      </>
    );
  }
  if (id === 'dreams' || id === 'quiet') {
    return (
      <>
        <circle cx="210" cy="90" r="28" fill="none" stroke="#f0dca0" />
        <path d="M214 74a22 22 0 1 0 18 32 18 18 0 1 1-18-32z" fill="#0f0a14" />
        <path d="M70 170c40-30 80-10 120-24 30-10 70 4 100-8" fill="none" stroke="rgba(240,220,160,.4)" />
      </>
    );
  }
  if (id === 'kline') {
    return <circle cx="180" cy="140" r="70" fill="none" stroke="#d4b06a" strokeDasharray="8 6" />;
  }
  if (id === 'match') {
    return (
      <>
        <path d="M120 180 C140 80 220 80 240 180" fill="none" stroke="#c0392b" strokeWidth="1.5" />
        <circle cx="128" cy="120" r="18" fill="none" stroke="#d4b06a" />
        <circle cx="232" cy="120" r="18" fill="none" stroke="#d4b06a" />
      </>
    );
  }
  if (id === 'tarot' || id === 'astro') {
    return (
      <>
        <rect x="150" y="70" width="64" height="96" rx="6" fill="none" stroke="#d4b06a" />
        <circle cx="182" cy="112" r="14" fill="none" stroke="#f0dca0" />
        <path d="M80 60l6 14h14l-11 8 4 14-13-8-13 8 4-14-11-8h14z" fill="none" stroke="#d4b06a" />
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
        <path d="M80 60h150v150H80z" fill="none" stroke="#d4b06a" />
        <path d="M250 200c30-40 40-90 10-130" fill="none" stroke="#8a6a30" strokeWidth="3" />
      </>
    );
  }
  if (id === 'fengshui') {
    return (
      <>
        <circle cx="180" cy="140" r="80" fill="none" stroke="#d4b06a" />
        <circle cx="180" cy="140" r="52" fill="none" stroke="rgba(240,220,160,.5)" />
        <path d="M180 70 L188 140 L180 150 L172 140 Z" fill="#c0392b" />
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
