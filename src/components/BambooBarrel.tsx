type BarrelProps = { shaking?: boolean; drawn?: boolean };

const CHARS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** Deterministic jitter so the fan looks hand-placed, not stamped. */
function jitter(seed: number, range: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return ((x - Math.floor(x)) - 0.5) * 2 * range;
}

type ExtraStick = { angle: number; top: number; width: number; char: string; variant: number };

function row(count: number, spread: number, offset: number, topBase: number, width: number, seedBase: number): ExtraStick[] {
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0 : i / (count - 1);
    const angle = -spread + t * spread * 2 + offset + jitter(seedBase + i, 0.7);
    const edge = Math.pow(Math.abs(angle) / 36, 1.6);
    return {
      angle,
      top: topBase + edge * 118 + jitter(seedBase + i * 3, 13),
      width: width + jitter(seedBase + i * 7, 0.8),
      char: CHARS[(i * 3 + seedBase) % CHARS.length],
      variant: (i * 7 + seedBase) % 3,
    };
  });
}

/* Back row deeper-toned/shorter, mid row offset between the photo sticks.
   Photo has ~17 sticks; 22 + 18 extra gives the full 54-stick density.
   Every extra stick is fully opaque solid bamboo — rows are told apart
   only by tone depth, never by translucency or blur. */
const BACK_ROW = row(22, 34.5, 0, 196, 18, 5);
const MID_ROW = row(18, 32.5, 1.9, 176, 19, 23);

/* Bamboo body gradients sampled from the photo sticks (centre ~#dea664,
   highlight ~#f4d194, dark edge ~#7d5128). Three solid tone variants per
   row so neighbouring sticks differ like real bamboo; the back row is
   the same bamboo a shade deeper. All stops are opaque colours. */
const BODY_STOPS: Record<'mid' | 'back', string[][]> = {
  mid: [
    ['#8a5a30', '#c08c4e', '#e2b26e', '#eec887', '#dda963', '#b98548', '#8a5a30'],
    ['#85562c', '#b98548', '#dda963', '#e8ba78', '#d6a05a', '#b27f42', '#85562c'],
    ['#8f5f33', '#c69555', '#e8ba78', '#f2d194', '#e2b26e', '#bd8547', '#8f5f33'],
  ],
  back: [
    ['#75502a', '#a97c42', '#cfa15f', '#dfb678', '#c99e5c', '#a3743d', '#75502a'],
    ['#70502a', '#a3743d', '#c99e5c', '#d9ae6f', '#bf9454', '#9a6c38', '#70502a'],
    ['#7a552e', '#b08248', '#d6a866', '#e6c184', '#d2a866', '#ab7c44', '#7a552e'],
  ],
};
const STOP_OFFSETS = [0, 0.07, 0.22, 0.48, 0.72, 0.92, 1];

/* Red tips sampled from the photo (~#732c25), drawn as two solid facets
   so the point reads as a real sharpened, lacquered tip. */
const TIP_FACETS = {
  mid: { left: '#93392a', right: '#6e271e', edge: '#471a14', char: '#93281f' },
  back: { left: '#7e3124', right: '#5d2119', edge: '#3c1510', char: '#7e231b' },
} as const;

function StickDefs() {
  return (
    <defs>
      {(['mid', 'back'] as const).map((rowName) =>
        BODY_STOPS[rowName].map((stops, v) => (
          <linearGradient key={`${rowName}${v}`} id={`barrel-bamboo-${rowName}-${v}`} x1="0" y1="0" x2="1" y2="0">
            {stops.map((color, i) => (
              <stop key={i} offset={STOP_OFFSETS[i]} stopColor={color} />
            ))}
          </linearGradient>
        )),
      )}
    </defs>
  );
}

function StickShape({ stick, dark }: { stick: ExtraStick; dark?: boolean }) {
  const cx = 432;
  const base = 668;
  const half = stick.width / 2;
  const topHalf = half * 0.92;
  const tipTop = stick.top;
  const tipBase = stick.top + 60;
  const rowName = dark ? 'back' : 'mid';
  const tip = TIP_FACETS[rowName];
  const grain = dark ? '#bd9454' : '#d9ae6f';
  return (
    <g transform={`rotate(${stick.angle.toFixed(2)} ${cx} ${base})`}>
      {/* solid bamboo body, near-parallel sides like the photo sticks */}
      <polygon
        points={`${cx - half},${base} ${cx - topHalf},${tipBase} ${cx + topHalf},${tipBase} ${cx + half},${base}`}
        fill={`url(#barrel-bamboo-${rowName}-${stick.variant})`}
        stroke={dark ? '#5f3c1e' : '#6e4522'}
        strokeWidth="1.6"
        strokeLinejoin="miter"
      />
      {/* one solid grain streak, close in tone like the photo's grain */}
      <line x1={cx + half * 0.28} y1={base} x2={cx + topHalf * 0.28} y2={tipBase + 10} stroke={grain} strokeWidth="1.3" />
      {/* solid red tip, two facets meeting at a sharp centre ridge */}
      <polygon points={`${cx - topHalf},${tipBase} ${cx},${tipTop} ${cx},${tipBase}`} fill={tip.left} />
      <polygon points={`${cx},${tipTop} ${cx + topHalf},${tipBase} ${cx},${tipBase}`} fill={tip.right} />
      <polygon
        points={`${cx - topHalf},${tipBase} ${cx},${tipTop} ${cx + topHalf},${tipBase}`}
        fill="none"
        stroke={tip.edge}
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
      {!dark && (
      <text
        x={cx}
        y={tipBase + 42}
        textAnchor="middle"
        fontSize="19"
        fontWeight="700"
        fill={tip.char}
        fontFamily="'Noto Serif CJK SC',serif"
      >
        {stick.char}
      </text>
      )}
    </g>
  );
}

/** Approved photo, split into back / sticks / one rising stick / front,
 *  with two solid SVG rows behind the photo sticks for full 54-stick density. */
export function BambooBarrel({ shaking = false, drawn = false }: BarrelProps) {
  return (
    <div className={`barrel-stack${shaking ? ' is-shake' : ''}${drawn ? ' is-drawn' : ''}`} role="img" aria-label="竹签筒">
      <img src="/barrel/back.png" alt="" />
      <svg className="barrel-extra" viewBox="0 0 864 1152" aria-hidden="true" shapeRendering="geometricPrecision">
        <StickDefs />
        {BACK_ROW.map((stick, i) => <StickShape key={`b${i}`} stick={stick} dark />)}
        {MID_ROW.map((stick, i) => <StickShape key={`m${i}`} stick={stick} />)}
      </svg>
      <img className="barrel-sticks" src="/barrel/sticks.png" alt="" />
      <img className="barrel-one" src="/barrel/stick.png" alt="" />
      <img src="/barrel/front.png" alt="" />
    </div>
  );
}
