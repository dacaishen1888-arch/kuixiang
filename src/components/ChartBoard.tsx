import type { BaziChart } from '../lib/bazi.ts';

const FILL: Record<string, string> = { 木: '#7f9a90', 火: '#c0392b', 土: '#d4b06a', 金: '#e7d7a8', 水: '#6d8ea8' };
const GAN_EL: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_EL: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const ROWS = ['天干', '地支', '藏干', '十神', '纳音', '星运', '空亡'] as const;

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
}: {
  chart: BaziChart;
  year: number;
  trend?: Array<{ year: number; close: number }>;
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
  return (
    <div className="bazi-board stack">
      <section className="panel bazi-energy">
        <h2 className="serif">五行能量</h2>
        <svg viewBox="0 0 160 160" className="ring" role="img" aria-label="五行占比">
          {scores.map(([name, value], index) => {
            const start = scores.slice(0, index).reduce((sum, [, item]) => sum + item, 0) / total;
            const end = start + value / total;
            const a0 = start * Math.PI * 2 - Math.PI / 2;
            const a1 = end * Math.PI * 2 - Math.PI / 2;
            const x0 = 80 + Math.cos(a0) * 58;
            const y0 = 80 + Math.sin(a0) * 58;
            const x1 = 80 + Math.cos(a1) * 58;
            const y1 = 80 + Math.sin(a1) * 58;
            return <path key={name} d={`M80 80 L${x0} ${y0} A58 58 0 ${end - start > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={FILL[name] ?? '#d4b06a'} />;
          })}
          <circle cx="80" cy="80" r="28" fill="#140c18" />
          <text x="80" y="84" textAnchor="middle" fill="#f0dca0" fontSize="14">{chart.strength.dayMaster}</text>
        </svg>
        <ul className="energy-legend">
          {scores.map(([name, value]) => (
            <li key={name}><i style={{ background: FILL[name] }} />{name} {Math.round((value / total) * 100)}%</li>
          ))}
        </ul>
        <p>{chart.strength.label} · 喜用 {chart.strength.favored.join('、') || '—'} · 日主 {chart.strength.dayMaster}{chart.strength.dayElement}</p>
      </section>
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
