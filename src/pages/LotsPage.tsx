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
  const sticks = [12, 27, 36, 48, 7];
  return (
    <svg className={`lot-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 220 280" role="img" aria-label="签筒">
      <defs>
        <linearGradient id="bronze" x1="0" x2="1">
          <stop offset="0" stopColor="#2a1c28" />
          <stop offset="0.28" stopColor="#6e5844" />
          <stop offset="0.55" stopColor="#c4b08a" />
          <stop offset="0.78" stopColor="#7a624c" />
          <stop offset="1" stopColor="#241820" />
        </linearGradient>
        <linearGradient id="slip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4efe4" />
          <stop offset="1" stopColor="#d9cbb4" />
        </linearGradient>
        <filter id="tube-shade" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="4" floodColor="#08020c" floodOpacity="0.55" />
        </filter>
      </defs>
      <ellipse cx="110" cy="252" rx="74" ry="12" fill="rgba(8,2,12,.55)" />
      {sticks.map((id, index) => {
        const x = 78 + index * 14;
        const tilt = (index - 2) * 6;
        return (
          <g key={id} transform={`rotate(${tilt} ${x} 90)`}>
            <rect x={x} y="28" width="14" height="86" rx="6" fill="url(#slip)" stroke="#8a6a48" />
            <text x={x + 7} y="74" textAnchor="middle" fill="#3a2418" fontSize="8" transform={`rotate(90 ${x + 7} 74)`}>第{id}签</text>
          </g>
        );
      })}
      <g filter="url(#tube-shade)">
        <path d="M46 112h128l-12 112c-8 26-96 26-104 0z" fill="url(#bronze)" />
        <path d="M62 128c18 10 78 10 98 0" fill="none" stroke="rgba(240,220,160,.35)" strokeWidth="3" />
        <path d="M56 148h108" stroke="#8a6844" strokeWidth="7" />
        <path d="M58 148h104" stroke="#e7d3a4" strokeWidth="1.4" />
        <path d="M62 196h96" stroke="#6a5038" strokeWidth="2" />
        <ellipse cx="110" cy="112" rx="64" ry="16" fill="#5a4638" stroke="#d4b06a" strokeWidth="2" />
        <ellipse cx="110" cy="112" rx="42" ry="9" fill="#140814" />
        <ellipse cx="110" cy="112" rx="42" ry="9" fill="none" stroke="#000" strokeWidth="3" opacity="0.35" />
        <ellipse cx="92" cy="106" rx="18" ry="4" fill="rgba(240,220,160,.28)" />
      </g>
    </svg>
  );
}
