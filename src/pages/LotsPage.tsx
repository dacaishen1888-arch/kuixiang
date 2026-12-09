import { useEffect, useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { LOTS, drawLot, type Lot } from '../lib/lots.ts';
import { readLot } from '../lib/read-advice.ts';

const LOG_KEY = 'kuixiang-lot-log';
type LogItem = { id: number; level: string; at: string };

const STICKS = Array.from({ length: 21 }, (_, index) => ({
  x: 108 + (index % 7) * 9 + (index % 3) * 2,
  h: 78 + (index % 5) * 10,
  label: ['一', '二', '三', '四', '五', '七', '九', '十一', '十三', '十五', '十八', '廿一', '廿四', '廿七', '三十', '卅三', '卅六', '卅九', '四二', '四五', '四八'][index],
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
    <svg className={`lot-tube${shaking ? ' is-shake' : ''}`} viewBox="0 0 280 360" role="img" aria-label="签筒">
      <ellipse cx="140" cy="318" rx="78" ry="16" fill="#8a6230" />
      <path d="M78 168 h124 v132 h-124 z" fill="#c9954a" />
      <path d="M78 168 h124 v18 h-124 z" fill="#e7c98a" />
      <ellipse cx="140" cy="168" rx="62" ry="16" fill="#5a3a18" />
      {STICKS.map((stick, index) => (
        <g key={stick.label} className={drawn && index === 3 ? 'stick out' : 'stick'} transform={`translate(${stick.x} ${168 - stick.h})`}>
          <rect width="7" height={stick.h + 86} rx="1.2" fill="#f3e2b8" stroke="#c9a46a" strokeWidth="0.4" />
          <text x="3.5" y="16" textAnchor="middle" fontSize="6" fill="#6a4a22">{stick.label}</text>
        </g>
      ))}
      <path d="M70 176 h140 v128 c0 18 -32 28 -70 28 s-70 -10 -70 -28 z" fill="url(#tube)" />
      <ellipse cx="140" cy="176" rx="70" ry="16" fill="none" stroke="#f6e7c4" strokeWidth="3" />
      <text x="140" y="230" textAnchor="middle" fill="#5a3414" fontSize="13">心诚</text>
      <text x="140" y="268" textAnchor="middle" fill="#3a2410" fontSize="42" fontFamily="serif">签</text>
      <defs>
        <linearGradient id="tube" x1="0" x2="1">
          <stop offset="0" stopColor="#a87432" />
          <stop offset="0.45" stopColor="#f0d7a0" />
          <stop offset="1" stopColor="#8a5a28" />
        </linearGradient>
      </defs>
    </svg>
  );
}
