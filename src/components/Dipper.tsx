const STARS = [
  { name: '天枢', x: 36, y: 150 },
  { name: '天璇', x: 108, y: 198 },
  { name: '天玑', x: 186, y: 168 },
  { name: '天权', x: 236, y: 112 },
  { name: '玉衡', x: 318, y: 86 },
  { name: '开阳', x: 392, y: 58 },
  { name: '摇光', x: 470, y: 22 },
];

const PATH = STARS.map((star, index) => `${index === 0 ? 'M' : 'L'}${star.x} ${star.y}`).join(' ');

export function Dipper() {
  return (
    <div className="dipper" aria-hidden="true">
      <svg className="dipper-svg" viewBox="0 0 500 230">
        <g className="dipper-drift">
          <path id="dipper-path" className="dipper-draw" d={PATH} fill="none" />
          <path className="dipper-bowl" d={`M${STARS[0].x} ${STARS[0].y} L${STARS[3].x} ${STARS[3].y}`} fill="none" />
          {STARS.map((star, index) => (
            <g key={star.name}>
              <circle className="dipper-glow" cx={star.x} cy={star.y} r="7" style={{ animationDelay: `${index * 0.28}s` }} />
              <circle className="dipper-star" cx={star.x} cy={star.y} r="2.4" style={{ animationDelay: `${index * 0.35}s` }} />
              <text className="dipper-name" x={star.x + 8} y={star.y - 8}>{star.name}</text>
            </g>
          ))}
          <circle className="dipper-spark" r="2.6">
            <animateMotion dur="8s" repeatCount="indefinite" begin="1.8s" rotate="0">
              <mpath href="#dipper-path" />
            </animateMotion>
          </circle>
        </g>
      </svg>
    </div>
  );
}
