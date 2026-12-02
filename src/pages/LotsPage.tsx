import { useEffect, useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';
import { playTone } from '../lib/sound.ts';
import { readLot } from '../lib/read-advice.ts';

const PRICE = PRODUCTS.find((item) => item.id === 'lot-extra');
const LOG = 'kuixiang-lot-log';

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [phase, setPhase] = useState<'idle' | 'shake' | 'fly' | 'open'>('idle');
  const [question, setQuestion] = useState('');
  const [note, setNote] = useState('');
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('lot', Date.now()));
  const [log, setLog] = useState<string[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOG) ?? '[]') as string[];
      if (Array.isArray(saved)) setLog(saved);
    } catch { /* 空 */ }
  }, []);

  function finish(next: Lot) {
    setLot(next);
    setPhase(reduce ? 'open' : 'fly');
    const line = `第${next.id}签 · ${next.level} · ${question || '未写所问'}`;
    const rows = [line, ...log].slice(0, 12);
    setLog(rows);
    localStorage.setItem(LOG, JSON.stringify(rows));
    if (!reduce) window.setTimeout(() => setPhase('open'), 700);
  }

  function shake() {
    if (phase === 'shake' || phase === 'fly') return;
    if (!consumeAllowance('lot', Date.now())) {
      setNote(`今日免费求签已用。再求一支是 ${PRICE ? formatYuan(PRICE.amountCents) : ''}，支付完成前不会多摇一支。`);
      return;
    }
    setFreeLeft(false);
    setNote('');
    setPhase('shake');
    playTone(392, 0.08);
    window.setTimeout(() => finish(drawLot(Date.now())), reduce ? 0 : 700);
  }

  return (
    <div className="lots-stage">
      <p className="lots-vert">心诚则灵</p>
      <header className="lots-head">
        <h2 className="serif">有求必应灵签</h2>
        <em>WHERE THE HEART IS TRUE</em>
        <p>写下所问，摇一支签。诗和解说留在这一页，不把所问送出去。</p>
      </header>
      <label className="field lots-ask">所问之事
        <input value={question} maxLength={80} placeholder="请输入您心中所问之事" onChange={(event) => setQuestion(event.target.value)} />
      </label>
      <LotTube shaking={phase === 'shake'} />
      <button className="btn gold lots-go" type="button" onClick={shake} disabled={phase === 'shake' || phase === 'fly'}>
        {phase === 'shake' ? '摇签中' : '开始摇签'}
      </button>
      <p className="note">{freeLeft ? `今日还可免费摇 1 支，共 ${LOTS.length} 支。` : `今日免费已用。下一支 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
      {note && <p className="callout">{note}</p>}
      {!freeLeft && <button className="btn line" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'lot-extra', meta: question }) }).then((result) => setNote(result.ok ? '再求一签的订单已记下，待支付。不会因此多摇一支。' : result.message))}>记下再求订单</button>}
      {(phase === 'fly' || phase === 'open') && lot && (
        <div className={`lot-pop ${phase === 'open' ? 'is-open' : ''}`} role="dialog" aria-label="签文">
          <article className="slip lot-face" data-lot={lot.id}>
            <div className="slip-head">
              <div>
                <div className="date-y">第 {lot.id} 签</div>
                <h2 className="serif date-md">{lot.level}</h2>
              </div>
              <div className="seal serif">签</div>
            </div>
            {phase === 'fly' ? <p className="serif lot-fly-title">第{lot.id}签</p> : (
              <>
                <p className="serif poem">{lot.poem}</p>
                <p>{lot.explain}</p>
                <div className="lot-facts">
                  <p><b>事业</b>{lot.work}</p>
                  <p><b>财运</b>{lot.wealth}</p>
                  <p><b>婚姻</b>{lot.marriage}</p>
                  <p><b>健康</b>{lot.health}</p>
                  <p><b>出行</b>{lot.travel}</p>
                </div>
                <ReadingPanel reading={readLot(lot)} />
                <button className="btn line" type="button" onClick={() => setPhase('idle')}>收起</button>
              </>
            )}
          </article>
        </div>
      )}
      <button className="lots-log" type="button" onClick={() => setLogOpen((value) => !value)}>签文记录 {log.length}</button>
      {logOpen && (
        <aside className="panel lots-log-panel">
          <h3 className="serif">签文记录</h3>
          {log.length === 0 ? <p className="note">还没有摇过。</p> : log.map((item) => <p key={item}>{item}</p>)}
          <label className="field">按签号查阅
            <input type="number" min={1} max={LOTS.length} onChange={(event) => {
              const found = lotById(Number(event.target.value));
              if (found) { setLot(found); setPhase('open'); }
            }} />
          </label>
        </aside>
      )}
    </div>
  );
}

function LotTube({ shaking }: { shaking: boolean }) {
  const sticks = ['六十四', '五十八', '四十七', '三十六', '二十八', '二十一', '九', '三'];
  const cx = 210;
  const bodyW = 228;
  const bodyH = 214;
  const top = 268;
  const mouth = top + 8;
  return (
    <svg className={`lot-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 420 620" role="img" aria-label="签筒">
      <defs>
        <radialGradient id="lot-halo" cx="50%" cy="62%">
          <stop offset="0" stopColor="rgba(232,190,110,.55)" />
          <stop offset="0.45" stopColor="rgba(180,130,60,.18)" />
          <stop offset="1" stopColor="rgba(180,130,60,0)" />
        </radialGradient>
        <linearGradient id="rose-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#1a1024" />
          <stop offset="0.18" stopColor="#3a2048" />
          <stop offset="0.42" stopColor="#5a3060" />
          <stop offset="0.68" stopColor="#2c1838" />
          <stop offset="1" stopColor="#120816" />
        </linearGradient>
        <linearGradient id="ivory" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e4d2ae" />
          <stop offset="0.45" stopColor="#fbf6ea" />
          <stop offset="1" stopColor="#c9b48a" />
        </linearGradient>
        <linearGradient id="bronze-ring" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f8ecc8" />
          <stop offset="0.35" stopColor="#c4a15a" />
          <stop offset="0.7" stopColor="#8a6230" />
          <stop offset="1" stopColor="#3a2814" />
        </linearGradient>
        <pattern id="meander" width="16" height="12" patternUnits="userSpaceOnUse">
          <path d="M1 2 h6 v4 h-3 v-2 h-3 v5 h8 v3 h-12 v-6 h3 v3 h3 v-3 h-2 z" fill="none" stroke="#3a2414" strokeWidth="1.1" />
        </pattern>
        <radialGradient id="mouth-well" cx="50%" cy="40%">
          <stop offset="0" stopColor="#050308" />
          <stop offset="1" stopColor="#2a1820" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy="360" rx="150" ry="120" fill="url(#lot-halo)" />
      <ellipse cx={cx} cy="548" rx="120" ry="16" fill="rgba(0,0,0,.45)" />
      {sticks.map((label, index) => {
        const angle = -16 + (32 * index) / (sticks.length - 1);
        const x = 78 + index * 32;
        return (
          <g key={label} className="lot-stick" transform={`rotate(${angle} ${x + 12} ${mouth})`}>
            <rect x={x} y="36" width="24" height="236" rx="3" fill="url(#ivory)" stroke="#b08958" />
            <circle cx={x + 12} cy="52" r="4" fill="#c0392b" />
            <text x={x + 12} y="74" textAnchor="middle" fill="#8a5a28" fontSize="15" fontFamily="KX Serif, serif">
              {label.split('').map((char, charIndex) => <tspan key={charIndex} x={x + 12} dy={charIndex === 0 ? 0 : 16}>{char}</tspan>)}
            </text>
          </g>
        );
      })}
      <rect x={cx - bodyW / 2} y={top} width={bodyW} height={bodyH} fill="url(#rose-wood)" />
      <path d={`M${cx - 90} ${top + 36}c30 8 150 8 180 0M${cx - 84} ${top + 78}c28 7 140 7 168 0M${cx - 78} ${top + 124}c24 6 132 6 156 0M${cx - 86} ${top + 168}c26 7 146 7 172 0`} fill="none" stroke="rgba(90,50,110,.55)" strokeWidth="1.4" />
      <rect x={cx - bodyW / 2} y={top + 10} width={bodyW} height="22" fill="url(#bronze-ring)" />
      <rect x={cx - bodyW / 2} y={top + 12} width={bodyW} height="18" fill="url(#meander)" opacity="0.9" />
      <rect x={cx - bodyW / 2} y={top + bodyH - 32} width={bodyW} height="22" fill="url(#bronze-ring)" />
      <rect x={cx - bodyW / 2} y={top + bodyH - 30} width={bodyW} height="18" fill="url(#meander)" opacity="0.9" />
      <ellipse cx={cx} cy={top + bodyH - 10} rx={bodyW / 2} ry="18" fill="url(#bronze-ring)" />
      <circle cx={cx} cy={top + bodyH / 2} r="42" fill="url(#bronze-ring)" />
      <circle cx={cx} cy={top + bodyH / 2} r="34" fill="#4a3018" />
      <circle cx={cx} cy={top + bodyH / 2 - 6} r="28" fill="none" stroke="rgba(248,236,200,.35)" />
      <text x={cx} y={top + bodyH / 2 + 10} textAnchor="middle" fill="#f6e7c4" fontSize="28" fontFamily="KX Serif, serif">签</text>
      <ellipse cx={cx} cy={mouth} rx={bodyW / 2} ry="26" fill="#3a2430" stroke="#e7c98a" strokeWidth="3" />
      <ellipse cx={cx} cy={mouth + 2} rx={bodyW / 2 - 18} ry="16" fill="url(#mouth-well)" />
      <ellipse cx={cx - 28} cy={mouth - 4} rx="36" ry="6" fill="rgba(246,231,196,.22)" />
    </svg>
  );
}
