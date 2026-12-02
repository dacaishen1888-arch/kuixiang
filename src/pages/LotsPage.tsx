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
  return (
    <svg className={`lot-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 280 340" role="img" aria-label="签筒">
      <defs>
        <linearGradient id="rose-wood" x1="0" x2="1">
          <stop offset="0" stopColor="#1a0c16" />
          <stop offset="0.18" stopColor="#4a2434" />
          <stop offset="0.46" stopColor="#6a3830" />
          <stop offset="0.72" stopColor="#3a1c28" />
          <stop offset="1" stopColor="#120810" />
        </linearGradient>
        <linearGradient id="ivory" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7d7b8" />
          <stop offset="0.5" stopColor="#f8f1e2" />
          <stop offset="1" stopColor="#d9c49a" />
        </linearGradient>
        <linearGradient id="bronze-ring" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f6e7c4" />
          <stop offset="0.4" stopColor="#a88448" />
          <stop offset="1" stopColor="#4a321c" />
        </linearGradient>
        <radialGradient id="mouth-well" cx="50%" cy="35%">
          <stop offset="0" stopColor="#07040a" />
          <stop offset="1" stopColor="#3a241c" />
        </radialGradient>
      </defs>
      <ellipse cx="140" cy="312" rx="96" ry="12" fill="rgba(0,0,0,.35)" />
      {sticks.map((label, index) => {
        const x = 62 + index * 20;
        const tilt = (index - 3.5) * 6.5;
        return (
          <g key={label} className="lot-stick" transform={`rotate(${tilt} ${x + 11} 156)`}>
            <rect x={x} y="28" width="22" height="132" rx="3" fill="url(#ivory)" stroke="#c4a36a" />
            <circle cx={x + 11} cy="40" r="3.2" fill="#c0392b" />
            <text x={x + 11} y="58" textAnchor="middle" fill="#8a6230" fontSize="13" fontFamily="KX Serif, serif">
              {label.split('').map((char, charIndex) => <tspan key={charIndex} x={x + 11} dy={charIndex === 0 ? 0 : 15}>{char}</tspan>)}
            </text>
          </g>
        );
      })}
      <rect x="48" y="168" width="184" height="128" fill="url(#rose-wood)" />
      <path d="M62 196c28 8 128 8 156 0M66 230c24 6 120 6 148 0M70 258c20 5 110 5 136 0" fill="none" stroke="rgba(90,48,40,.55)" />
      <ellipse cx="140" cy="176" rx="92" ry="16" fill="url(#bronze-ring)" />
      <ellipse cx="140" cy="296" rx="92" ry="16" fill="url(#bronze-ring)" />
      {Array.from({ length: 16 }, (_, index) => {
        const left = 56 + index * 10.5;
        return (
          <g key={index}>
            <path d={`M${left} 170 h4 v-6 h4 v6 h4`} fill="none" stroke="#3a2414" strokeWidth="1.1" />
            <path d={`M${left} 302 h4 v6 h4 v-6 h4`} fill="none" stroke="#3a2414" strokeWidth="1.1" />
          </g>
        );
      })}
      <circle cx="140" cy="236" r="28" fill="url(#bronze-ring)" />
      <circle cx="140" cy="236" r="22" fill="#4a3018" />
      <text x="140" y="244" textAnchor="middle" fill="#f6e7c4" fontSize="22" fontFamily="KX Serif, serif">签</text>
      <ellipse cx="140" cy="168" rx="92" ry="22" fill="#5a3828" stroke="#e4c98a" strokeWidth="2" />
      <ellipse cx="140" cy="168" rx="70" ry="14" fill="url(#mouth-well)" />
      <ellipse cx="116" cy="162" rx="26" ry="5" fill="rgba(246,231,196,.25)" />
    </svg>
  );
}
