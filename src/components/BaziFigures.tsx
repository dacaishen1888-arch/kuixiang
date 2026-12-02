import type { BaziChart } from '../lib/bazi.ts';

const EL_COLOR: Record<string, string> = { 木: '#8fd18a', 火: '#ff8a4a', 土: '#e2a24a', 金: '#f4efe8', 水: '#8ec4ea' };
const TEN_GODS = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'] as const;

function bars(rows: Array<{ name: string; value: number; color?: string }>) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <svg viewBox="0 0 280 140" className="fig" role="img">
      {rows.map((row, index) => {
        const h = Math.max(4, (row.value / max) * 96);
        const x = 16 + index * (248 / rows.length);
        return (
          <g key={row.name}>
            <rect x={x} y={112 - h} width="28" height={h} fill={row.color ?? '#e4d2a8'} rx="4" />
            <text x={x + 14} y="128" textAnchor="middle" fill="#e7d0dc" fontSize="12">{row.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function BaziFigures({ chart }: { chart: BaziChart }) {
  const elements = (Object.keys(chart.strength.scores) as Array<keyof typeof chart.strength.scores>).map((name) => ({
    name,
    value: chart.strength.scores[name],
    color: EL_COLOR[name],
  }));
  const gods = new Map<string, number>();
  const tally = (name: string) => {
    const key = name === '偏官' ? '七杀' : name === '枭神' ? '偏印' : name;
    if (!(TEN_GODS as readonly string[]).includes(key)) return;
    gods.set(key, (gods.get(key) ?? 0) + 1);
  };
  for (const pillar of chart.pillars) {
    tally(pillar.shiShen);
    for (const hidden of pillar.hide) tally(hidden.shiShen);
  }
  const godRows = TEN_GODS.map((name) => ({ name, value: gods.get(name) ?? 0 }));
  const godMax = Math.max(...godRows.map((row) => row.value), 1);
  const sha = new Map<string, number>();
  for (const item of chart.shenSha) sha.set(item.name, (sha.get(item.name) ?? 0) + 1);
  const shaRows = [...sha.entries()].map(([name, value]) => ({ name, value }));
  const yun = chart.daYun.filter((row) => row.ganZhi).slice(0, 8);
  const yunMax = Math.max(...yun.map((row) => row.endAge), 1);
  return (
    <div className="fig-grid">
      <article className="panel"><h3 className="serif">五行</h3>{bars(elements)}</article>
      <article className="panel god-card">
        <h3 className="serif">十神</h3>
        <ol className="god-rows">
          {godRows.map((row) => (
            <li key={row.name}>
              <b>{row.name}</b>
              <span className="god-track"><i style={{ width: `${(row.value / godMax) * 100}%` }} /></span>
              <em>{row.value}</em>
            </li>
          ))}
        </ol>
      </article>
      <article className="panel"><h3 className="serif">神煞</h3>{shaRows.length ? bars(shaRows) : <p className="note">这张盘没有列入常见神煞。</p>}</article>
      <article className="panel">
        <h3 className="serif">大运</h3>
        <svg viewBox="0 0 280 140" className="fig" role="img" aria-label="大运起止岁数">
          {yun.map((row, index) => {
            const y = 18 + index * 15;
            const w = Math.max(8, ((row.endAge - row.startAge) / yunMax) * 160);
            return (
              <g key={row.ganZhi}>
                <text x="4" y={y} fill="#e7d0dc" fontSize="11">{row.ganZhi}</text>
                <rect x="48" y={y - 9} width={w} height="10" fill="#e4d2a8" rx="3" />
                <text x={56 + w} y={y} fill="#f6e7c4" fontSize="11">{row.startAge}-{row.endAge}</text>
              </g>
            );
          })}
        </svg>
      </article>
    </div>
  );
}
