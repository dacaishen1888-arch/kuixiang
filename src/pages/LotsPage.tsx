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
  const sticks = ['一', '三', '七', '九', '十二', '十八', '二十一', '二十八', '三十六', '四十七', '五十八', '六十四'];
  const mouth = 168;
  return (
    <svg className={`lot-tube bamboo-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 280 360" role="img" aria-label="竹签筒">
      <defs>
        <linearGradient id="bamboo" x1="0" x2="1">
          <stop offset="0" stopColor="#5a3a1c" />
          <stop offset="0.2" stopColor="#c4924a" />
          <stop offset="0.48" stopColor="#f0d7a0" />
          <stop offset="0.76" stopColor="#a56a30" />
          <stop offset="1" stopColor="#3a2410" />
        </linearGradient>
        <linearGradient id="stick" x1="0" x2="1">
          <stop offset="0" stopColor="#e07a28" />
          <stop offset="0.45" stopColor="#f6d48a" />
          <stop offset="1" stopColor="#c46a20" />
        </linearGradient>
        <linearGradient id="hoop" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f8ecc8" />
          <stop offset="0.5" stopColor="#c4a15a" />
          <stop offset="1" stopColor="#6a4a20" />
        </linearGradient>
      </defs>
      {sticks.map((label, index) => {
        const angle = -12 + (24 * index) / (sticks.length - 1);
        const x = 104 + (index - (sticks.length - 1) / 2) * 7;
        const top = 28 + (index % 4) * 10;
        return (
          <g key={label} className="lot-stick" transform={`rotate(${angle} ${x} ${mouth})`}>
            <rect x={x - 4.5} y={top} width="9" height="210" rx="4" fill="url(#stick)" />
            <circle cx={x} cy={top + 8} r="2" fill="#c0392b" />
            <text x={x} y={top + 22} textAnchor="middle" fill="#6a3a14" fontSize="8" fontFamily="KX Serif, serif">{label}</text>
          </g>
        );
      })}
      <path className="tube-body" d="M78 156h124v150c0 16-28 26-62 26s-62-10-62-26z" fill="url(#bamboo)" />
      <path d="M86 198h108M88 236h104M90 274h100" fill="none" stroke="#6a4420" strokeWidth="4" opacity="0.7" />
      <rect x="118" y="210" width="18" height="40" rx="2" fill="url(#hoop)" />
      <text x="127" y="236" textAnchor="middle" fill="#3a2410" fontSize="14" fontFamily="KX Serif, serif">签</text>
      <rect x="74" y="156" width="132" height="14" fill="url(#hoop)" />
      <ellipse cx="140" cy="164" rx="66" ry="16" fill="#2a1a0c" />
      <ellipse cx="140" cy="160" rx="56" ry="10" fill="#120c08" />
      <rect x="74" y="300" width="132" height="12" fill="url(#hoop)" />
      <ellipse cx="140" cy="332" rx="70" ry="12" fill="url(#hoop)" />
    </svg>
  );
}
