import { useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';
import { playTone } from '../lib/sound.ts';
import { readLot } from '../lib/read-advice.ts';

const PRICE = PRODUCTS.find((item) => item.id === 'lot-extra');

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [shaking, setShaking] = useState(false);
  const [number, setNumber] = useState('1');
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('lot', Date.now()));
  const [note, setNote] = useState('');
  const [question, setQuestion] = useState('');

  function shake() {
    if (!consumeAllowance('lot', Date.now())) {
      setNote(`今日免费求签已用。再求一支是 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。按号查阅不占这次免费。`);
      return;
    }
    setFreeLeft(false);
    setNote('');
    setShaking(true);
    playTone(392, 0.08);
    window.setTimeout(() => playTone(523, 0.16), 500);
    window.setTimeout(() => {
      setLot(drawLot(Date.now()));
      setShaking(false);
    }, 700);
  }

  function lookup() {
    setLot(lotById(Number(number)) ?? null);
  }

  return (
    <div className="lot-stage">
      <section className={`panel stack lot-ask ${shaking ? 'is-shake' : ''}`}>
        <p className="lot-pill">{freeLeft ? '每日免费摇签 1/1' : '今日免费已用'} · 解签 {PRICE ? formatYuan(PRICE.amountCents) : ''}</p>
        <h2 className="serif">求签</h2>
        <label className="field">心中所问
          <input value={question} maxLength={80} placeholder="请输入您心中所问之事" onChange={(event) => setQuestion(event.target.value)} />
        </label>
        <LotTube shaking={shaking} />
        <p className="note">共 {LOTS.length} 支签。摇签每天免费一次，要点下面的按钮才会用掉。按号查阅不占次数。</p>
        <p className="note">{freeLeft ? '今日还可免费摇 1 支。' : `今日免费已用。下一支 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
        {note && <p className="callout">{note}</p>}
        <button className={`btn gold ${shaking ? 'shake' : ''}`} onClick={shake} disabled={shaking}>{shaking ? '摇动中' : '开始摇签'}</button>
        {!freeLeft && <button className="btn line" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'lot-extra' }) }).then((result) => setNote(result.ok ? '再求一签的订单已记下，待支付。不会因此多摇一支。' : result.message))}>记下再求订单</button>}
        <label className="field">
          签号
          <input type="number" min={1} max={LOTS.length} value={number} onChange={(e) => setNumber(e.target.value)} />
        </label>
        <button className="btn line" onClick={lookup}>查阅</button>
      </section>
      <article className={`slip ${shaking ? 'shake' : ''}`}>
        {lot ? (
          <>
            <div className="slip-head">
              <div>
                <div className="date-y">第 {lot.id} 签</div>
                <h2 className="serif date-md">{lot.level}</h2>
              </div>
              <div className="seal serif">灵签</div>
            </div>
            <p className="serif poem">{lot.poem}</p>
            <p>{lot.explain}</p>
            <div className="lot-facts">
              <p><b>事业</b>{lot.work}</p>
              <p><b>财运</b>{lot.wealth}</p>
              <p><b>婚姻</b>{lot.marriage}</p>
              <p><b>健康</b>{lot.health}</p>
              <p><b>出行</b>{lot.travel}</p>
            </div>
          </>
        ) : (
          <div className="slip-wait">
            <SlipOutline />
            <h2 className="serif">摇一支，问一事</h2>
            <p>先把所问写成一句，再摇签。诗和解说会落在这张签上。</p>
          </div>
        )}
      </article>
      {lot && <ReadingPanel reading={readLot(lot)} />}
    </div>
  );
}

function LotTube({ shaking }: { shaking: boolean }) {
  return (
    <svg className={`lot-tube ${shaking ? 'is-shake' : ''}`} viewBox="0 0 200 260" role="img" aria-label="签筒">
      <ellipse cx="100" cy="228" rx="62" ry="12" fill="rgba(212,176,106,.28)" />
      <g>
        <rect x="78" y="28" width="6" height="78" rx="1" fill="#f0dca0" transform="rotate(-8 81 60)" />
        <rect x="96" y="18" width="6" height="88" rx="1" fill="#f6efe2" />
        <rect x="114" y="30" width="6" height="76" rx="1" fill="#d4b06a" transform="rotate(7 117 60)" />
        <rect x="70" y="40" width="5" height="64" rx="1" fill="#c0392b" transform="rotate(-14 72 70)" />
        <rect x="124" y="42" width="5" height="62" rx="1" fill="#8a6a30" transform="rotate(12 126 70)" />
      </g>
      <path d="M58 92h84l-8 112c-6 28-62 28-68 0z" fill="#6a3a22" stroke="#d4b06a" strokeWidth="2" />
      <path d="M64 118h72" stroke="#f0dca0" strokeWidth="3" />
      <path d="M68 168h64" stroke="#8a6a30" strokeWidth="3" />
      <ellipse cx="100" cy="92" rx="42" ry="12" fill="#4a2816" stroke="#f0dca0" />
      <ellipse cx="100" cy="92" rx="28" ry="7" fill="#1a0e0c" />
      <circle cx="46" cy="70" r="1.4" fill="#f0dca0" />
      <circle cx="154" cy="64" r="1.2" fill="#f0dca0" />
      <circle cx="132" cy="48" r="1" fill="#fff6df" />
      <text x="100" y="156" textAnchor="middle" fill="#f0dca0" fontSize="22" fontFamily="KX Serif, serif">签</text>
    </svg>
  );
}

function SlipOutline() {
  return (
    <svg className="slip-outline" viewBox="0 0 120 176" aria-hidden="true">
      <rect x="8" y="8" width="104" height="160" rx="4" fill="none" stroke="#d4b06a" />
      <rect x="16" y="16" width="88" height="144" fill="none" stroke="rgba(212,176,106,.45)" />
      <path d="M32 48h56M32 64h48M32 80h56M32 96h40" stroke="rgba(240,220,160,.45)" />
      <circle cx="60" cy="128" r="12" fill="none" stroke="#c0392b" />
    </svg>
  );
}
