import { useEffect, useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { LOTS, drawLot, type Lot } from '../lib/lots.ts';
import { readLot } from '../lib/read-advice.ts';

const LOG_KEY = 'kuixiang-lot-log';
type LogItem = { id: number; level: string; at: string };

const MOUTH = 280;
const LIFT = 110;
function cnNum(value: number): string {
  const digit = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (value <= 10) return value === 10 ? '十' : digit[value];
  if (value < 20) return `十${digit[value % 10]}`;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${digit[tens]}十${ones ? digit[ones] : ''}`;
}
const STICKS = Array.from({ length: 26 }, (_, index) => ({
  x: 50 + index * 8.5,
  shown: 120 + (index % 5) * 8,
  label: String(index + 1),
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

  useEffect(() => {
    if (!lot) return;
    const id = window.setTimeout(() => {
      const result = document.querySelector('.lot-result');
      if (!result) return;
      const box = result.getBoundingClientRect();
      if (box.top >= 0 && box.bottom <= window.innerHeight) return;
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 1200);
    return () => window.clearTimeout(id);
  }, [lot]);

  function shake() {
    if (shaking) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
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
        <Tube shaking={shaking} liftedId={lot?.id ?? null} />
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

function Tube({ shaking, liftedId }: { shaking: boolean; liftedId: number | null }) {
  const lifted = liftedId == null ? -1 : liftedId % STICKS.length;
  return (
    <svg className={`lot-tube${shaking ? ' is-shake' : ''}`} viewBox="0 0 320 640" role="img" aria-label="签筒">
      <defs>
        <linearGradient id="tube" x1="0" x2="1">
          <stop offset="0" stopColor="#8a5a28" />
          <stop offset="0.42" stopColor="#f3ddaa" />
          <stop offset="1" stopColor="#7a4e22" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="612" rx="108" ry="16" fill="#6a4520" />
      <path d="M48 288 h224 v300 h-224 z" fill="#c9954a" />
      <ellipse cx="160" cy={MOUTH} rx="104" ry="20" fill="#3a2412" />
      {STICKS.map((stick, index) => {
        const rise = index === lifted ? LIFT : 0;
        const top = MOUTH - stick.shown - rise;
        return (
          <g key={stick.x} className="stick" transform={`translate(${stick.x} ${top})`}>
            <rect width="7.6" height={stick.shown + rise + 150} rx="1.2" fill={rise ? '#fff6d8' : '#f3e2b8'} stroke={rise ? '#f6e7c4' : '#b8893e'} strokeWidth={rise ? 1.4 : 0.5} />
          </g>
        );
      })}
      <path d="M40 298 h240 v292 c0 26 -54 36 -120 36 s-120 -10 -120 -36 z" fill="url(#tube)" />
      <ellipse cx="160" cy="298" rx="120" ry="20" fill="none" stroke="#f6e7c4" strokeWidth="4" />
      <text x="160" y="430" textAnchor="middle" fill="#5a3414" fontSize="18">心诚</text>
      <text x="160" y="520" textAnchor="middle" fill="#3a2410" fontSize="72" fontFamily="serif">签</text>
      {lifted >= 0 && (
        <text x="160" y={MOUTH - STICKS[lifted].shown - LIFT - 8} textAnchor="middle" fill="#f6e7c4" fontSize="18">第{cnNum(liftedId ?? 0)}签</text>
      )}
    </svg>
  );
}
