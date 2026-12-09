import { useEffect, useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { LOTS, drawLot, type Lot } from '../lib/lots.ts';
import { readLot } from '../lib/read-advice.ts';

const LOG_KEY = 'kuixiang-lot-log';
type LogItem = { id: number; level: string; at: string };

const MOUTH = 188;
const STICKS = Array.from({ length: 16 }, (_, index) => ({
  x: 78 + index * 8.6,
  shown: 108 + (index % 4) * 8,
  label: ['一', '三', '五', '七', '九', '十一', '十三', '十五', '十八', '廿一', '廿四', '廿七', '三十', '卅三', '卅六', '四二'][index],
}));

function readLog(): LogItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]') as LogItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [shaking, setShaking] = useState(false);
  const [ask, setAsk] = useState('');
  const [log, setLog] = useState<LogItem[]>([]);

  useEffect(() => { setLog(readLog()); }, []);

  function shake() {
    if (shaking) return;
    setShaking(true);
    window.setTimeout(() => {
      const next = drawLot(Date.now());
      setLot(next);
      setShaking(false);
      const item = { id: next.id, level: next.level, at: new Date().toLocaleString('zh-CN', { hour12: false }) };
      const nextLog = [item, ...readLog()].slice(0, 8);
      localStorage.setItem(LOG_KEY, JSON.stringify(nextLog));
      setLog(nextLog);
    }, 900);
  }

  return (
    <div className="lots-page">
      <div className="lots-stage">
        <h2 className="serif lots-title">有求必应灵签</h2>
        <label className="field lots-ask">
          所问之事
          <input value={ask} maxLength={40} placeholder="请写入您心中所问之事" onChange={(event) => setAsk(event.target.value)} />
        </label>
        <Tube shaking={shaking} drawn={Boolean(lot)} />
        <button className="btn gold lots-go" type="button" onClick={shake} disabled={shaking}>{shaking ? '摇动中' : '开始摇签'}</button>
        <p className="note">共 {LOTS.length} 支。问一件具体的事，签只解释这一问。</p>
        {lot && (
          <article className="lot-result">
            <h3 className="serif">第 {lot.id} 签 · {lot.level}</h3>
            <p className="serif">{lot.poem}</p>
            <p>{lot.explain}</p>
          </article>
        )}
        <section className="lot-log">
          <h3 className="serif">求签记录</h3>
          {log.length === 0 ? <p className="note">还没有记录。摇过的签会留在这台浏览器里。</p> : (
            <ul>
              {log.map((item) => <li key={`${item.at}-${item.id}`}><b>第 {item.id} 签 · {item.level}</b><span>{item.at}</span></li>)}
            </ul>
          )}
        </section>
      </div>
      <aside className="lot-side">
        <p>心诚则灵</p>
        <p>先把事情说清楚，再摇。签文写在页内，不另开一页。</p>
      </aside>
      {lot && <ReadingPanel reading={readLot(lot)} />}
    </div>
  );
}

function Tube({ shaking, drawn }: { shaking: boolean; drawn: boolean }) {
  return (
    <svg className={`lot-tube${shaking ? ' is-shake' : ''}`} viewBox="0 0 300 480" role="img" aria-label="签筒">
      <defs>
        <linearGradient id="tube" x1="0" x2="1">
          <stop offset="0" stopColor="#8a5a28" />
          <stop offset="0.42" stopColor="#f3ddaa" />
          <stop offset="1" stopColor="#7a4e22" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="452" rx="92" ry="16" fill="#6a4520" />
      <path d="M72 196 h156 v220 h-156 z" fill="#c9954a" />
      <ellipse cx="150" cy={MOUTH} rx="78" ry="18" fill="#3a2412" />
      {STICKS.map((stick, index) => {
        const lift = drawn && index === 8 ? 46 : 0;
        const top = MOUTH - stick.shown - lift;
        return (
          <g key={stick.label} className="stick" transform={`translate(${stick.x} ${top})`}>
            <rect width="8" height={stick.shown + lift + 120} rx="1.4" fill="#f6e7c4" stroke="#b8893e" strokeWidth="0.6" />
            <text x="4" y="14" textAnchor="middle" fontSize="7" fill="#6a4a22">{stick.label}</text>
          </g>
        );
      })}
      <path d="M64 206 h172 v214 c0 22 -38 32 -86 32 s-86 -10 -86 -32 z" fill="url(#tube)" />
      <ellipse cx="150" cy="206" rx="86" ry="18" fill="none" stroke="#f6e7c4" strokeWidth="3.5" />
      <text x="150" y="292" textAnchor="middle" fill="#5a3414" fontSize="16">心诚</text>
      <text x="150" y="360" textAnchor="middle" fill="#3a2410" fontSize="64" fontFamily="serif">签</text>
    </svg>
  );
}
