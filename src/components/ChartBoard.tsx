import type { BaziChart } from '../lib/bazi.ts';

const FILL: Record<string, string> = { 木: '#5fa36a', 火: '#d0573e', 土: '#c9a25a', 金: '#e6d6a8', 水: '#4f7fb8' };
const GAN_EL: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_EL: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const ROWS = ['天干', '地支', '藏干', '十神', '纳音', '星运', '空亡'] as const;

function EnergyRing({ scores, total, dayMaster }: { scores: Array<[string, number]>; total: number; dayMaster: string }) {
  const cx = 200;
  const cy = 200;
  const outer = 96;
  const inner = 56;
  const gap = 0.04;
  const point = (angle: number, radius: number) => [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  const labels: Array<{ name: string; pct: number; angle: number; radius: number }> = [];
  scores.forEach(([name, value], index) => {
    const start = scores.slice(0, index).reduce((sum, [, item]) => sum + item, 0) / total;
    const span = value / total;
    if (span <= 0) return;
    labels.push({ name, pct: Math.round(span * 100), angle: (start + span / 2) * Math.PI * 2 - Math.PI / 2, radius: 132 });
  });
  for (let i = 1; i < labels.length; i += 1) {
    const prev = labels[i - 1]!;
    const cur = labels[i]!;
    const [px, py] = point(prev.angle, prev.radius);
    const [x, y] = point(cur.angle, cur.radius);
    if (Math.hypot(x - px, y - py) < 52) cur.radius += 18;
  }
  return (
    <svg viewBox="-30 -30 460 460" className="energy-ring" role="img" aria-label="五行占比">
      <defs>
        <filter id="ring-shade" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#120810" floodOpacity="0.55" />
        </filter>
        <radialGradient id="ring-disc" cx="38%" cy="32%">
          <stop offset="0" stopColor="#f8ecc8" />
          <stop offset="0.55" stopColor="#c4a15a" />
          <stop offset="1" stopColor="#6a4a20" />
        </radialGradient>
      </defs>
      {scores.map(([name, value], index) => {
        const start = scores.slice(0, index).reduce((sum, [, item]) => sum + item, 0) / total;
        const span = value / total;
        if (span <= 0) return null;
        const a0 = start * Math.PI * 2 - Math.PI / 2 + gap / 2;
        const a1 = (start + span) * Math.PI * 2 - Math.PI / 2 - gap / 2;
        if (a1 <= a0) return null;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const [x0, y0] = point(a0, outer);
        const [x1, y1] = point(a1, outer);
        const [ix1, iy1] = point(a1, inner);
        const [ix0, iy0] = point(a0, inner);
        return (
          <g key={name} filter="url(#ring-shade)">
            <path d={`M ${x0} ${y0} A ${outer} ${outer} 0 ${large} 1 ${x1} ${y1} L ${ix1} ${iy1} A ${inner} ${inner} 0 ${large} 0 ${ix0} ${iy0} Z`} fill={FILL[name]} stroke="#1a1020" strokeWidth="1" />
          </g>
        );
      })}
      {labels.map(({ name, pct, angle, radius }) => {
        const [lx, ly] = point(angle, radius);
        const anchor = lx < cx - 8 ? 'end' : lx > cx + 8 ? 'start' : 'middle';
        return (
          <text key={name} x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle" fill="#f4ead2" fontSize="14" fontFamily="KX Serif, serif">{name} {pct}%</text>
        );
      })}
      <circle cx={cx} cy={cy} r={inner - 6} fill="#1a1020" />
      <circle cx={cx} cy={cy} r="28" fill="url(#ring-disc)" />
      <path d={`M ${cx - 36} ${cy - 18} A 40 18 0 0 1 ${cx + 36} ${cy - 18}`} fill="none" stroke="#fff6d8" strokeWidth="2" opacity="0.55" />
      <text x={cx} y={cy - 6} textAnchor="middle" fill="#f4ead2" fontSize="28" fontFamily="KX Serif, serif">{dayMaster}</text>
      <text x={cx} y={cy + 26} textAnchor="middle" fill="#b7a588" fontSize="12">日主</text>
    </svg>
  );
}

export function ChartSkeleton() {
  return (
    <div className="bazi-board stack" aria-busy="true">
      <section className="panel"><h2 className="serif">五行能量</h2><p className="note">正在按节气排四柱…</p></section>
      <section className="panel"><h2 className="serif">专业四柱排盘</h2><p className="note">四柱、藏干、十神先留空，排完再填。</p></section>
      <section className="panel"><h2 className="serif">大运 / 流年</h2><p className="note">大运起止还在算。</p></section>
    </div>
  );
}

export function ChartBoard({
  chart,
  year,
  trend,
  slot = 'all',
}: {
  chart: BaziChart;
  year: number;
  trend?: Array<{ year: number; close: number }>;
  slot?: 'all' | 'energy' | 'rest';
}) {
  const scores = Object.entries(chart.strength.scores) as Array<[string, number]>;
  const total = scores.reduce((sum, [, value]) => sum + value, 0) || 1;
  const gods = new Map<string, number>();
  for (const pillar of chart.pillars) {
    gods.set(pillar.shiShen, (gods.get(pillar.shiShen) ?? 0) + 1);
    for (const hidden of pillar.hide) gods.set(hidden.shiShen, (gods.get(hidden.shiShen) ?? 0) + 1);
  }
  const godMax = Math.max(1, ...gods.values());
  const decade = chart.daYun.find((row) => row.ganZhi && year >= row.startYear && year <= row.endYear) ?? chart.daYun.find((row) => row.ganZhi);
  const places = chart.shenSha.map((item) => ({ ...item, hits: item.where.split(/[、,，\s]+/).filter(Boolean).length || 1 }));
  const rareMax = Math.max(1, ...places.map((item) => item.hits));
  const closes = trend ?? [];
  const low = closes.length ? Math.min(...closes.map((item) => item.close)) : 0;
  const high = closes.length ? Math.max(...closes.map((item) => item.close)) : 1;
  const span = Math.max(1, high - low);
  const energy = (
      <section className="panel energy-card">
        <header className="energy-head">
          <h2 className="serif">五行能量流转</h2>
          <p>按这张盘的天干和藏干权重</p>
        </header>
        <div className="energy-split">
          <EnergyRing scores={scores} total={total} dayMaster={chart.strength.dayMaster} />
          <div className="energy-side">
            <ul className="energy-legend">
              {scores.map(([name, value]) => {
                const pct = Math.round((value / total) * 100);
                return (
                  <li key={name}>
                    <i style={{ background: FILL[name] }} />
                    <b>{name}</b>
                    <em>{pct}%</em>
                    <span className="track"><i style={{ width: `${pct}%`, background: FILL[name] }} /></span>
                  </li>
                );
              })}
            </ul>
            <div className="energy-pills">
              <span>{chart.strength.band}</span>
              <span>喜用 {chart.strength.favored.join('、') || '—'}</span>
              <span>日主 {chart.strength.dayMaster}{chart.strength.dayElement}</span>
            </div>
            <p>{chart.strength.note}{chart.strength.bridge ? ` ${chart.strength.bridge}` : ''}</p>
          </div>
        </div>
      </section>
  );
  if (slot === 'energy') return energy;
  return (
    <div className="bazi-board stack">
      {slot === 'all' && energy}
      <section className="panel">
        <h2 className="serif">专业四柱排盘</h2>
        <table className="table bazi-table">
          <thead><tr><th></th>{chart.pillars.map((pillar) => <th key={pillar.key}>{pillar.label}</th>)}</tr></thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row}>
                <th>{row}</th>
                {chart.pillars.map((pillar) => (
                  <td key={pillar.key} className={`serif ${row === '天干' ? `el-${GAN_EL[pillar.gan] ?? ''}` : ''} ${row === '地支' ? `el-${ZHI_EL[pillar.zhi] ?? ''}` : ''}`}>
                    {row === '天干' && pillar.gan}
                    {row === '地支' && pillar.zhi}
                    {row === '藏干' && pillar.hide.map((item) => item.gan).join('')}
                    {row === '十神' && pillar.shiShen}
                    {row === '纳音' && pillar.naYin}
                    {row === '星运' && pillar.diShi}
                    {row === '空亡' && pillar.xunKong}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2 className="serif">大运 / 流年</h2>
        <div className="dayun">
          {chart.daYun.filter((row) => row.ganZhi).slice(0, 8).map((row) => (
            <div key={row.index} className={row.index === decade?.index ? 'on' : ''}>
              <b className="serif">{row.ganZhi}</b>
              <span>{row.startAge}–{row.endAge}岁</span>
            </div>
          ))}
        </div>
        {decade && (
          <div className="year-trend" aria-label="流年干支">
            {decade.liuNian.map((row) => (
              <span key={row.year} className={row.year === year ? 'is-now' : ''}>{row.ganZhi}</span>
            ))}
          </div>
        )}
        {closes.length > 1 && (
          <svg className="trend-line" viewBox="0 0 240 64" role="img" aria-label="流年开收">
            <polyline
              fill="none"
              stroke="#d4b06a"
              strokeWidth="2"
              points={closes.map((item, index) => {
                const x = (index / (closes.length - 1)) * 232 + 4;
                const y = 56 - ((item.close - low) / span) * 48;
                return `${x},${y}`;
              }).join(' ')}
            />
          </svg>
        )}
        <p className="note">大运干支和流年干支来自这张盘。折线只在有流年开收时画出，不另造事业、财运分数。</p>
      </section>
      <section className="panel">
        <h2 className="serif">十神占比</h2>
        {[...gods.entries()].map(([name, count]) => (
          <div className="bar-row" key={name}>
            <span>{name}</span>
            <div className="track"><i style={{ width: `${(count / godMax) * 100}%` }} /></div>
            <em>{count}</em>
          </div>
        ))}
        <p className="note">根数是四柱天干加藏干，柱高按本盘最多的一项。</p>
      </section>
      <section className="panel">
        <h2 className="serif">神煞稀有度</h2>
        {places.length === 0 ? <p className="note">这张盘没有列出常见神煞。</p> : places.sort((a, b) => a.hits - b.hits).map((item) => (
          <div className="bar-row" key={`${item.name}-${item.where}`}>
            <span>{item.name}</span>
            <div className="track"><i style={{ width: `${(item.hits / rareMax) * 100}%` }} /></div>
            <em>{item.hits <= 1 ? '本盘少见' : '本盘多见'} · {item.where}</em>
          </div>
        ))}
        <p className="note">稀有只比这张盘里的落点数，不写人口百分比。</p>
      </section>
    </div>
  );
}
