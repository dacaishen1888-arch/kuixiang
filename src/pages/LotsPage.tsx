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

function mix(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function LotTube({ shaking }: { shaking: boolean }) {
  const mouth = 168;
  const rand = mix(20261202);
  const labels = ['一', '二', '三', '四', '五', '七', '九', '十一', '十三', '十五', '十八', '二十一', '二十四', '二十七', '三十一', '三十六', '四十二', '四十七', '五十三', '五十八'];
  const sticks = labels.map((label, index) => {
    const span = labels.length - 1;
    const shown = 52 + (index % 3) * 28 + (index % 2) * 12;
    const width = 7.4 + (index % 4) * 0.7;
    rand();
    return {
      label,
      angle: -40 + (index / span) * 80,
      x: 140,
      top: mouth - shown,
      width,
      depth: rand(),
      tone: rand(),
      delay: `${(rand() * 0.12).toFixed(3)}s`,
    };
  }).sort((a, b) => a.depth - b.depth);
  return (
    <svg className={`lot-tube bamboo-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 280 320" preserveAspectRatio="xMidYMid meet" role="img" aria-label="竹签筒">
      <defs>
        <linearGradient id="bamboo" x1="0" x2="1">
          <stop offset="0" stopColor="#4a3014" />
          <stop offset="0.18" stopColor="#c4924a" />
          <stop offset="0.42" stopColor="#f3e2b4" />
          <stop offset="0.58" stopColor="#e0b15a" />
          <stop offset="0.82" stopColor="#8a5a28" />
          <stop offset="1" stopColor="#3a2410" />
        </linearGradient>
        <filter id="tube-glow" x="-40%" y="-10%" width="180%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <clipPath id="tube-clip">
          <path d="M78 162c0-18 28-28 62-28s62 10 62 28v96c0 22-28 34-62 34s-62-12-62-34z" />
        </clipPath>
        <clipPath id="rim-back"><rect x="64" y="130" width="152" height="24" /></clipPath>
        <clipPath id="tube-front"><rect x="0" y="178" width="280" height="142" /></clipPath>
      </defs>
      <ellipse cx="140" cy="292" rx="78" ry="16" fill="#e7b15a" opacity="0.35" filter="url(#tube-glow)" />
      <path d="M78 162c0-18 28-28 62-28s62 10 62 28v96c0 22-28 34-62 34s-62-12-62-34z" fill="url(#bamboo)" />
      <ellipse cx="140" cy="154" rx="64" ry="14" fill="#1a120c" />
      <ellipse cx="140" cy="154" rx="68" ry="15" fill="none" stroke="#e7c98a" strokeWidth="1.4" clipPath="url(#rim-back)" />
      {sticks.map((stick) => {
        const light = stick.tone > 0.5 ? '#f6e2b0' : '#e7b56a';
        const dark = stick.tone > 0.5 ? '#c4843a' : '#a86828';
        const chars = [...stick.label];
        return (
          <g key={stick.label} className="lot-stick" style={{ animationDelay: stick.delay }} transform={`rotate(${stick.angle.toFixed(2)} ${stick.x.toFixed(1)} ${mouth})`}>
            <path d={`M${stick.x.toFixed(1)} ${(stick.top - 18).toFixed(1)} l${(stick.width * 0.85).toFixed(1)} 12 l-${(stick.width * 0.4).toFixed(1)} 6 h-${(stick.width * 0.9).toFixed(1)} l-${(stick.width * 0.4).toFixed(1)} -6 z`} fill={dark} />
            <path d={`M${(stick.x - stick.width * 0.35).toFixed(1)} ${(stick.top - 4).toFixed(1)} h${(stick.width * 0.7).toFixed(1)}`} stroke="#f8edd4" strokeWidth="0.8" />
            <rect x={stick.x - stick.width / 2} y={stick.top} width={stick.width} height={mouth - stick.top + 96} rx={stick.width / 2} fill={light} />
            <rect x={stick.x - 0.4} y={stick.top + 8} width="0.7" height={mouth - stick.top - 16} fill={dark} opacity="0.35" />
            <text x={stick.x} y={stick.top + 14} textAnchor="middle" fill="#4a2c14" fontSize="7" fontFamily="KX Serif, serif">
              {chars.map((char, index) => <tspan key={char + index} x={stick.x} dy={index === 0 ? 0 : 8}>{char}</tspan>)}
            </text>
          </g>
        );
      })}
      <g clipPath="url(#tube-front)">
        <path d="M78 162c0-18 28-28 62-28s62 10 62 28v96c0 22-28 34-62 34s-62-12-62-34z" fill="url(#bamboo)" />
        <g clipPath="url(#tube-clip)" opacity="0.28" stroke="#6a4420" strokeWidth="0.6">
          {Array.from({ length: 18 }, (_, index) => <path key={index} d={`M${92 + index * 5.2} 150 v120`} />)}
        </g>
        <ellipse cx="140" cy="168" rx="58" ry="9" fill="none" stroke="#5c3a18" strokeWidth="1.2" opacity="0.7" />
        <ellipse cx="140" cy="214" rx="56" ry="8" fill="none" stroke="#4a3014" strokeWidth="1.1" opacity="0.65" />
        <text x="140" y="188" textAnchor="middle" fill="#6a4420" fontSize="11" fontFamily="KX Serif, serif">心诚</text>
        <text x="140" y="228" textAnchor="middle" fill="#3a2410" fontSize="42" fontFamily="KX Serif, serif">签</text>
      </g>
      <path d="M74 156a66 16 0 0 0 132 0" fill="none" stroke="#e7c98a" strokeWidth="1.6" />
      <ellipse cx="140" cy="286" rx="74" ry="11" fill="#6a4424" />
      <ellipse cx="140" cy="282" rx="68" ry="8" fill="url(#bamboo)" />
    </svg>
  );
}
