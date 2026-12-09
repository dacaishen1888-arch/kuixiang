function cn(value: number): string {
  const digit = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (value <= 10) return value === 10 ? '十' : digit[value];
  if (value < 20) return `十${digit[value % 10]}`;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${digit[tens]}十${ones ? digit[ones] : ''}`;
}

const COUNT = 27;

export function BambooBarrel() {
  const mouth = 268;
  const cx = 180;
  const sticks = Array.from({ length: COUNT }, (_, index) => {
    const t = index / (COUNT - 1);
    const angle = -34 + t * 68 + ((index % 2) === 0 ? -1.4 : 1.1);
    const shown = 108 + (index % 5) * 16 + (index % 3) * 7;
    const width = 6.4 + (index % 4) * 0.85;
    return { index, angle, shown, width, label: cn(index + 1) };
  }).sort((a, b) => Math.abs(b.angle) - Math.abs(a.angle));

  return (
    <svg className="bamboo-barrel" viewBox="0 0 360 460" role="img" aria-label="紫金竹筒与扇形签条">
      <defs>
        <linearGradient id="barrel-body" x1="0" x2="1">
          <stop offset="0" stopColor="#2a1438" />
          <stop offset="0.18" stopColor="#8a5a3a" />
          <stop offset="0.4" stopColor="#f3e2b4" />
          <stop offset="0.55" stopColor="#e7c98a" />
          <stop offset="0.78" stopColor="#6a3878" />
          <stop offset="1" stopColor="#1a0c22" />
        </linearGradient>
        <linearGradient id="stick-face" x1="0" x2="1">
          <stop offset="0" stopColor="#a87840" />
          <stop offset="0.45" stopColor="#f6e7c4" />
          <stop offset="1" stopColor="#c4924a" />
        </linearGradient>
        <radialGradient id="mouth-dark" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#120810" />
          <stop offset="1" stopColor="#2a160c" />
        </radialGradient>
        <clipPath id="barrel-front">
          <rect x="40" y="278" width="280" height="160" />
        </clipPath>
        <filter id="barrel-glow" x="-30%" y="-20%" width="160%" height="150%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <ellipse cx="180" cy="420" rx="92" ry="16" fill="#e7c98a" opacity="0.28" filter="url(#barrel-glow)" />
      <path d="M92 262c0-22 40-36 88-36s88 14 88 36v118c0 26-40 40-88 40s-88-14-88-40z" fill="url(#barrel-body)" />
      <ellipse cx="180" cy="248" rx="90" ry="20" fill="url(#mouth-dark)" />
      <ellipse cx="180" cy="246" rx="96" ry="22" fill="none" stroke="#e7c98a" strokeWidth="1.6" opacity="0.85" />
      {sticks.map((stick) => {
        const chars = [...stick.label];
        return (
          <g key={stick.index} transform={`rotate(${stick.angle.toFixed(2)} ${cx} ${mouth})`}>
            <path
              d={`M${cx} ${mouth - stick.shown - 16} l${(stick.width * 0.72).toFixed(1)} 14 l-${(stick.width * 0.28).toFixed(1)} 4 h-${(stick.width * 0.88).toFixed(1)} l-${(stick.width * 0.28).toFixed(1)} -4 z`}
              fill="#241018"
            />
            <rect
              x={cx - stick.width / 2}
              y={mouth - stick.shown}
              width={stick.width}
              height={stick.shown + 86}
              rx={stick.width / 2}
              fill="url(#stick-face)"
            />
            <rect x={cx - 0.35} y={mouth - stick.shown + 10} width="0.7" height={stick.shown - 18} fill="#6a3878" opacity="0.28" />
            <text x={cx} y={mouth - stick.shown + 16} textAnchor="middle" fill="#3a2414" fontSize="6.5" fontFamily="KX Serif, serif">
              {chars.map((char, charIndex) => (
                <tspan key={char + charIndex} x={cx} dy={charIndex === 0 ? 0 : 7.2}>{char}</tspan>
              ))}
            </text>
          </g>
        );
      })}
      <g clipPath="url(#barrel-front)">
        <path d="M92 262c0-22 40-36 88-36s88 14 88 36v118c0 26-40 40-88 40s-88-14-88-40z" fill="url(#barrel-body)" />
        <ellipse cx="180" cy="300" rx="78" ry="8" fill="none" stroke="#4a2060" strokeWidth="1.1" opacity="0.55" />
        <ellipse cx="180" cy="348" rx="76" ry="8" fill="none" stroke="#4a2060" strokeWidth="1.1" opacity="0.45" />
        <text x="180" y="318" textAnchor="middle" fill="#4a2860" fontSize="13" fontFamily="KX Serif, serif">心诚</text>
        <text x="180" y="366" textAnchor="middle" fill="#2a1430" fontSize="46" fontFamily="KX Serif, serif">签</text>
      </g>
      <path d="M86 258c18 16 52 22 94 22s76-6 94-22" fill="none" stroke="#1a0c14" strokeWidth="8" opacity="0.55" />
      <path d="M84 252c20 18 54 24 96 24s76-6 96-24" fill="none" stroke="#e7c98a" strokeWidth="2" />
      <ellipse cx="180" cy="412" rx="86" ry="12" fill="#3a2048" />
      <ellipse cx="180" cy="406" rx="78" ry="8" fill="url(#barrel-body)" />
    </svg>
  );
}
