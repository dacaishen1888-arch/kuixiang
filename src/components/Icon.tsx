import { useId } from 'react';

/** 全站金线图标。size 56–72 用于入口卡，24–32 用于导航和按钮。 */
export function Mark({ id, size = 64 }: { id: string; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const stroke = '#e7c98a';
  const fill = '#5a3a78';
  if (id === 'quiet' || id === 'records') {
    return (
      <svg className="mark" width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        {id === 'quiet' ? <QuietGlyph /> : <RecordsGlyph />}
      </svg>
    );
  }
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`mk-g-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e7c4" />
          <stop offset="1" stopColor="#a88448" />
        </linearGradient>
        <radialGradient id={`mk-f-${uid}`} cx="38%" cy="32%">
          <stop offset="0" stopColor="#8a6aad" />
          <stop offset="1" stopColor="#2a1844" />
        </radialGradient>
      </defs>
      <Glyph id={id} stroke={stroke} fill={fill} />
    </svg>
  );
}

function QuietGlyph() {
  const pen = { stroke: '#e7c98a', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <>
      <path d="M16.6 3.4a4.7 4.7 0 1 0 .1 9.2 3.4 3.4 0 1 1-.1-9.2z" {...pen} fill="#6d4e96" fillOpacity="0.9" />
      <path d="M14 13.4c-1.4 2.4-1.2 4.8.1 6.4 1.3-1.8 1.1-4.2-.1-6.4z" {...pen} fill="#6d4e96" fillOpacity="0.55" />
      <path d="M14.1 18.6c-2.4-.6-5.4-1.5-6.6-3.4 2.4.4 4.6 1.6 6.6 3.4z" {...pen} fill="#6d4e96" fillOpacity="0.4" />
      <path d="M13.9 18.6c2.4-.6 5.4-1.5 6.6-3.4-2.4.4-4.6 1.6-6.6 3.4z" {...pen} fill="#6d4e96" fillOpacity="0.4" />
      <path d="M14 19.6c-3.2.4-6.2 1.8-7.2 3.6 2.8-.4 5.2-1.2 7.2-2.6 2 1.4 4.4 2.2 7.2 2.6-1-1.8-4-3.2-7.2-3.6z" {...pen} fill="#6d4e96" fillOpacity="0.28" />
      <path d="M5.6 24.6c2.4-1.1 4.8-1.1 8.4 0s6 1.1 8.4 0" {...pen} fill="none" />
    </>
  );
}

function RecordsGlyph() {
  const pen = { stroke: '#e7c98a', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <>
      <path d="M8.2 6.4c0 1.2 1.1 2 2.4 1.6 1-.3 1.6-1.4 1.6-2.6" {...pen} fill="none" />
      <path d="M10.6 7.2v14.2" {...pen} fill="none" />
      <path d="M10.6 8.2h10.2c1.3 0 2.2.7 2.2 1.8v8.4c0 1.1-.9 1.8-2.2 1.8H10.6" {...pen} fill="#6d4e96" fillOpacity="0.34" />
      <path d="M8.2 22.2c0-1.2 1.1-2 2.4-1.6 1 .3 1.6 1.4 1.6 2.6" {...pen} fill="none" />
      <path d="M13.4 11.6h6.4M13.4 14.4h4.8" {...pen} fill="none" />
      <circle cx="19.4" cy="17.2" r="2.35" {...pen} fill="#6d4e96" fillOpacity="0.72" />
      <path d="M19.4 15.8v2.8M18.1 17.2h2.6" {...pen} fill="none" strokeWidth="1.1" />
    </>
  );
}

function Glyph({ id, stroke, fill }: { id: string; stroke: string; fill: string }) {
  const pen = { stroke, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (id === 'bazi') {
    return (
      <>
        <rect x="10" y="14" width="8" height="36" rx="2" fill={fill} {...pen} />
        <rect x="22" y="8" width="8" height="42" rx="2" fill={fill} {...pen} />
        <rect x="34" y="16" width="8" height="34" rx="2" fill={fill} {...pen} />
        <rect x="46" y="12" width="8" height="38" rx="2" fill={fill} {...pen} />
      </>
    );
  }
  if (id === 'dreams') {
    return (
      <>
        <path d="M14 40c0-8 6-12 12-10 2-8 14-8 16 2 8 0 12 6 10 12H16" fill={fill} {...pen} />
        <path d="M40 18a8 8 0 1 0 8 10 7 7 0 0 1-8-10z" fill={fill} {...pen} />
      </>
    );
  }
  if (id === 'naming') {
    return (
      <>
        <path d="M16 12h24c2 10 2 22 0 34H16c2-12 2-22 0-34z" fill={fill} {...pen} />
        <path d="M22 24h14M22 32h10" {...pen} />
        <path d="M40 18l10 28" {...pen} />
      </>
    );
  }
  if (id === 'kline') {
    return (
      <>
        <ellipse cx="32" cy="32" rx="20" ry="8" fill={fill} {...pen} />
        <ellipse cx="32" cy="32" rx="8" ry="20" {...pen} />
        <circle cx="32" cy="32" r="3" fill="#f6e7c4" />
      </>
    );
  }
  if (id === 'match') {
    return (
      <>
        <circle cx="22" cy="30" r="10" fill={fill} {...pen} />
        <circle cx="42" cy="30" r="10" fill={fill} {...pen} />
        <path d="M22 40c6 10 14 10 20 0" stroke="#c45c58" strokeWidth="1.6" fill="none" />
      </>
    );
  }
  if (id === 'tarot' || id === 'lenormand') {
    return (
      <>
        <rect x="18" y="10" width="28" height="40" rx="3" fill={fill} {...pen} />
        <path d="M32 22l2 5h5l-4 3 1.5 5L32 32l-4.5 3 1.5-5-4-3h5z" {...pen} />
      </>
    );
  }
  if (id === 'astro') {
    return (
      <>
        <polyline points="14,40 26,22 36,30 50,16" {...pen} />
        <circle cx="14" cy="40" r="2.2" fill="#f6e7c4" />
        <circle cx="26" cy="22" r="2.2" fill="#f6e7c4" />
        <circle cx="36" cy="30" r="2.2" fill="#f6e7c4" />
        <circle cx="50" cy="16" r="2.2" fill="#f6e7c4" />
      </>
    );
  }
  if (id === 'fengshui') {
    return (
      <>
        <circle cx="32" cy="32" r="18" fill={fill} {...pen} />
        <circle cx="32" cy="32" r="8" {...pen} />
        <path d="M32 16l3 14-3 4-3-4z" fill="#f6e7c4" />
      </>
    );
  }
  if (id === 'lantern') {
    return (
      <>
        <path d="M32 8v6" {...pen} />
        <path d="M22 16h20l-2 4H24z" fill="#e7c98a" />
        <path d="M24 20h16c1 10 2 22 0 28H24c-2-6-1-18 0-28z" fill={fill} {...pen} />
        <path d="M24 48h16l-2 4H26z" fill="#c4a36a" />
      </>
    );
  }
  if (id === 'lots') {
    return (
      <>
        <rect x="22" y="14" width="4" height="18" rx="1" fill="#f6efe2" />
        <rect x="30" y="10" width="4" height="22" rx="1" fill="#f6efe2" />
        <rect x="38" y="14" width="4" height="18" rx="1" fill="#f6efe2" />
        <path d="M18 28h28v18c0 6-6 10-14 10s-14-4-14-10z" fill={fill} {...pen} />
      </>
    );
  }
  if (id === 'palm' || id === 'palm-left' || id === 'palm-right') {
    const flip = id === 'palm-right';
    const badge = id === 'palm-left' ? '先天' : id === 'palm-right' ? '后天' : '';
    return (
      <>
        <g transform={flip ? 'translate(64 0) scale(-1 1)' : undefined}>
          <path d="M24 40V24a3 3 0 0 1 6 0v10M30 34V20a3 3 0 0 1 6 0v14M36 34v-8a3 3 0 0 1 6 0v12c0 8-6 14-14 14s-12-4-12-10v-8a3 3 0 0 1 6 0v6" fill={fill} {...pen} />
        </g>
        {badge && <text x="32" y="60" textAnchor="middle" fill="#e7c98a" fontSize="8">{badge}</text>}
      </>
    );
  }
  if (id === 'face') {
    return (
      <>
        <ellipse cx="32" cy="32" rx="14" ry="18" fill={fill} {...pen} />
        <path d="M24 30h4M36 30h4M26 40c3 3 9 3 12 0" {...pen} />
      </>
    );
  }
  if (id === 'liuyao') {
    return (
      <>
        <circle cx="20" cy="28" r="8" fill={fill} {...pen} />
        <circle cx="36" cy="22" r="8" fill={fill} {...pen} />
        <circle cx="44" cy="36" r="8" fill={fill} {...pen} />
      </>
    );
  }
  if (id === 'almanac' || id === 'zheri') {
    return (
      <>
        <rect x="16" y="14" width="32" height="36" rx="3" fill={fill} {...pen} />
        <path d="M16 24h32M24 10v8M40 10v8" {...pen} />
      </>
    );
  }
  if (id === 'ziwei') {
    return (
      <>
        <circle cx="32" cy="32" r="16" fill={fill} {...pen} />
        <path d="M32 20l2 6h6l-5 4 2 6-5-3-5 3 2-6-5-4h6z" {...pen} />
      </>
    );
  }
  if (id === 'meihua') {
    return <path d="M32 18c4 6 4 10 0 14-4-4-4-8 0-14M22 28c6 2 10 4 10 8-4-1-8-3-10-8M42 28c-6 2-10 4-10 8 4-1 8-3 10-8" fill={fill} {...pen} />;
  }
  if (id === 'qimen' || id === 'shushu' || id === 'liuren' || id === 'xiaoliuren') {
    return (
      <>
        <rect x="14" y="14" width="36" height="36" rx="3" fill={fill} {...pen} />
        <path d="M26 14v36M38 14v36M14 26h36M14 38h36" {...pen} />
      </>
    );
  }
  return <circle cx="32" cy="32" r="16" fill={fill} {...pen} />;
}
