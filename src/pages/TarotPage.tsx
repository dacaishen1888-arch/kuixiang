import { useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { readTarot } from '../lib/read-advice.ts';
import { DECK, SPREADS, drawTarot, type Drawn } from '../lib/tarot.ts';

export function TarotPage() {
  const [spread, setSpread] = useState<(typeof SPREADS)[number]['id']>('three');
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const current = SPREADS.find((item) => item.id === spread) ?? SPREADS[1];

  function draw() {
    setDrawn(drawTarot(Date.now(), current.count));
  }

  return (
    <div className="page stack">
      <p className="note">牌组 {DECK.length} 张，线稿为本页所绘。正位与逆位随抽取变化，过一会儿再抽会换一组。</p>
      <div className="row">
        {SPREADS.map((item) => (
          <button key={item.id} className={`btn ${spread === item.id ? '' : 'line'}`} onClick={() => { setSpread(item.id); setDrawn([]); }}>
            {item.name}
          </button>
        ))}
        <button className="btn" onClick={draw}>抽牌</button>
      </div>
      <div className={`tarot-grid spread-${current.id}`}>
        {current.slots.map((slot, index) => {
          const item = drawn[index];
          if (!item) {
            return (
              <article key={slot} className="tarot-empty">
                <span className="muted">{slot}</span>
                <b className="serif">待抽</b>
              </article>
            );
          }
          return (
            <article key={`${item.card.id}-${index}`} className={item.reversed ? 'reversed' : ''}>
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
