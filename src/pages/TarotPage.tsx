import { useEffect, useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { readTarot } from '../lib/read-advice.ts';
import { DECK, SPREADS, drawTarot, type Drawn } from '../lib/tarot.ts';
import { playTone } from '../lib/sound.ts';

const PRICE = PRODUCTS.find((item) => item.id === 'tarot-key');

export function TarotPage() {
  const [spread, setSpread] = useState<(typeof SPREADS)[number]['id']>('three');
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [buying, setBuying] = useState(false);
  const [note, setNote] = useState('');
  const [keys, setKeys] = useState(0);
  const [showLog, setShowLog] = useState(false);
  useEffect(() => {
    void accountRequest<{ passes?: { tarot?: number } }>('/api/account').then((result) => {
      if (result.ok) setKeys(result.data.passes?.tarot ?? 0);
    });
  }, [drawn]);
  const current = SPREADS.find((item) => item.id === spread) ?? SPREADS[1];

  async function draw() {
    setNote('');
    if (allowanceFree('tarot', Date.now()) && consumeAllowance('tarot', Date.now())) {
      const next = drawTarot(Date.now(), current.count);
      setDrawn(next);
      playTone(440, 0.1);
      setHistory((prev) => [`试排 · ${current.name}`, ...prev].slice(0, 8));
      return;
    }
    const pass = await accountRequest<{ left: number }>('/api/entitlements/use', { method: 'POST', body: JSON.stringify({ kind: 'tarot' }) });
    if (!pass.ok) {
      setBuying(true);
      setNote('今日试排已用。完整再抽需要一枚牌钥。支付完成前，这里不会假装已经抽过付费牌。');
      return;
    }
    const next = drawTarot(Date.now(), current.count);
    setDrawn(next);
    setHistory((prev) => [`牌钥 · ${current.name}`, ...prev].slice(0, 8));
  }

  async function buyKey() {
    const result = await accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'tarot-key', meta: current.name }) });
    setNote(result.ok ? `牌钥订单已记下，${PRICE ? formatYuan(PRICE.amountCents) : ''}，待支付。` : result.message);
    setBuying(false);
  }

  return (
    <div className="page stack">
      <div className="section-title">
        <h2 className="serif">把困惑交给牌面</h2>
        <div className="actions">
          <button className="btn line" type="button" onClick={() => setShowLog((value) => !value)}>记录 {history.length}</button>
          <span className="note">解惑之钥 {keys} 枚</span>
        </div>
      </div>
      {showLog && <p className="note">{history.length ? history.join('、') : '这次还没有抽过。'}</p>}
      <p className="note">牌组 {DECK.length} 张，线稿为本页所绘。正位与逆位随抽取变化，过一会儿再抽会换一组。</p>
      <div className="row">
        {SPREADS.map((item) => (
          <button key={item.id} className={`btn ${spread === item.id ? '' : 'line'}`} onClick={() => { setSpread(item.id); setDrawn([]); }}>
            {item.name} · {item.count}张
          </button>
        ))}
        <button className="btn" onClick={() => void draw()}>抽牌</button>
      </div>
      {note && <p className="callout">{note}</p>}
      {buying && (
        <div className="panel stack">
          <h2 className="serif">购买牌钥</h2>
          <p>一枚牌钥用于一次完整牌阵，{PRICE ? formatYuan(PRICE.amountCents) : ''}。换牌阵本身不消耗。</p>
          <div className="actions">
            <button className="btn" type="button" onClick={() => void buyKey()}>记下订单</button>
            <button className="btn line" type="button" onClick={() => setBuying(false)}>先不买</button>
          </div>
        </div>
      )}
      {history.length > 0 && <p className="note">这次打开过的记录：{history.join('、')}</p>}
      <div className={`tarot-grid spread-${current.id}`}>
        {current.slots.map((slot, index) => {
          const item = drawn[index];
          if (!item) {
            return (
              <article key={slot} className="tarot-empty">
                <CardBack />
                <span className="muted">{slot}</span>
                <b className="serif">待抽</b>
              </article>
            );
          }
          return (
            <article key={`${item.card.id}-${index}`} className={`is-flip ${item.reversed ? 'reversed' : ''}`}>
              <CardArt id={item.card.id} />
              <b className="serif">{item.card.name}</b>
              <span className="muted">{slot} · {item.reversed ? '逆位' : '正位'}</span>
              <p>{item.reversed ? item.card.reversed : item.card.upright}</p>
            </article>
          );
        })}
      </div>
      {drawn.length > 0 && <ReadingPanel reading={readTarot(drawn)} />}
    </div>
  );
}

function CardBack() {
  return (
    <svg viewBox="0 0 80 120" className="card-art card-back" aria-hidden="true">
      <rect x="4" y="4" width="72" height="112" rx="6" fill="#1a1020" stroke="#d4b06a" />
      <rect x="10" y="10" width="60" height="100" rx="4" fill="none" stroke="#8a6a30" />
      <path d="M40 36l3 8h8l-6 5 2 8-7-4-7 4 2-8-6-5h8z" fill="none" stroke="#f0dca0" />
      <path d="M40 78c8 0 12 6 12 6s-4 8-12 8-12-8-12-8 4-6 12-6z" fill="none" stroke="#f0dca0" />
      <circle cx="40" cy="86" r="2" fill="#f0dca0" />
    </svg>
  );
}

function CardArt({ id }: { id: number }) {
  const suit = Math.floor(Math.max(0, id - 22) / 14);
  const major = id < 22;
  return (
    <svg viewBox="0 0 80 120" className="card-art" aria-hidden="true">
      <rect x="4" y="4" width="72" height="112" rx="6" fill="none" stroke="#c9a464" />
      {major ? <circle cx="40" cy="48" r={10 + (id % 5)} fill="none" stroke="#e3c98d" /> : <path d={suitPath(suit)} fill="none" stroke="#e3c98d" />}
      <text x="40" y="96" textAnchor="middle" fill="#f4efe4" fontSize="10">{id}</text>
    </svg>
  );
}

function suitPath(suit: number): string {
  if (suit === 0) return 'M40 28 L48 58 L32 58 Z';
  if (suit === 1) return 'M40 30 C52 46 52 62 40 70 C28 62 28 46 40 30';
  if (suit === 2) return 'M40 26 L40 72 M30 40 L50 40';
  return 'M28 36 H52 V64 H28 Z';
}
