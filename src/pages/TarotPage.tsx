import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { copyText } from '../lib/clipboard.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { readTarot } from '../lib/read-advice.ts';
import { readingText } from '../lib/reading.ts';
import { DECK, SPREADS, drawTarot, type Drawn } from '../lib/tarot.ts';
import { TAROT_LAYOUT, type SpreadId } from '../lib/tarot-layout.ts';
import { playTone } from '../lib/sound.ts';
import './tarot.css';

const PRICE = PRODUCTS.find((item) => item.id === 'tarot-key');
const LOG = 'kuixiang-tarot-log';
export function TarotPage() {
  const [spread, setSpread] = useState<(typeof SPREADS)[number]['id']>('three');
  const [question, setQuestion] = useState('');
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [shuffling, setShuffling] = useState(false);
  const [buying, setBuying] = useState(false);
  const [note, setNote] = useState('');
  const [keys, setKeys] = useState(0);
  const [saved, setSaved] = useState<string[]>([]);
  const current = SPREADS.find((item) => item.id === spread) ?? SPREADS[1];
  const slotRef = useRef<HTMLElement>(null);
  const [flash, setFlash] = useState(false);

  function pickSpread(id: (typeof SPREADS)[number]['id']) {
    setSpread(id);
    setDrawn([]);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 1200);
  }

  useEffect(() => {
    void accountRequest<{ passes?: { tarot?: number } }>('/api/account').then((result) => {
      if (result.ok) setKeys(result.data.passes?.tarot ?? 0);
    });
    try {
      const rows = JSON.parse(localStorage.getItem(LOG) ?? '[]') as string[];
      if (Array.isArray(rows)) setSaved(rows);
    } catch { /* 空记录 */ }
  }, [drawn]);

  function reveal(next: Drawn[]) {
    setShuffling(true);
    setDrawn([]);
    window.setTimeout(() => {
      setDrawn(next);
      setShuffling(false);
      playTone(440, 0.1);
    }, 700);
  }

  async function draw() {
    if (question.trim().length < 1) {
      setNote('先写下要问的事。');
      return;
    }
    setNote('');
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] || Date.now();
    if (allowanceFree('tarot', Date.now()) && consumeAllowance('tarot', Date.now())) {
      reveal(drawTarot(seed, current.count));
      return;
    }
    const pass = await accountRequest<{ left: number }>('/api/entitlements/use', { method: 'POST', body: JSON.stringify({ kind: 'tarot' }) });
    if (!pass.ok) {
      if (pass.message.includes('登录')) window.dispatchEvent(new Event('kuixiang-open-login'));
      setBuying(true);
      setNote(pass.message.includes('登录') ? '请先登录，再购买解惑之钥。未登录不会记订单。' : '今日试排已用。完整再抽需要一枚牌钥。支付完成前，这里不会假装已经抽过付费牌。');
      return;
    }
    reveal(drawTarot(seed, current.count));
  }

  async function buyKey() {
    const who = await accountRequest('/api/account');
    if (!who.ok) {
      window.dispatchEvent(new Event('kuixiang-open-login'));
      setNote('请先登录，再购买解惑之钥。');
      return;
    }
    const result = await accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'tarot-key', meta: `${current.name} · ${question.slice(0, 40)}` }) });
    setNote(result.ok ? `解惑之钥已记下订单，${PRICE ? formatYuan(PRICE.amountCents) : ''}，待支付。付清之前不会增加牌钥。` : result.message);
    setBuying(false);
  }

  function shareText() {
    const lines = drawn.map((item, index) => `${current.slots[index]} · ${item.card.name}${item.reversed ? '逆位' : '正位'} · ${item.reversed ? item.card.reversed : item.card.upright}`);
    return [`问题：${question}`, `牌阵：${current.name}`, ...lines, readingText(readTarot(drawn))].join('\n');
  }

  function save() {
    if (!drawn.length) return;
    const next = [shareText(), ...saved].slice(0, 12);
    localStorage.setItem(LOG, JSON.stringify(next));
    setSaved(next);
    setNote('这次占卜已留在这台浏览器的记录里。');
  }

  const layout = TAROT_LAYOUT[current.id];

  return (
    <div className="pg-tarot">
      <header className="ph"><div className="bc">首页 · <b>塔罗</b></div><div className="tt"><h1>塔罗</h1><SealMark char="牌" /></div><div className="sub">看这组牌指向哪一件事</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel"><div className="ptitle"><h2>要问的事</h2></div><div className="frow"><label className="f">写下具体问题<input className="in" maxLength={300} value={question} placeholder="写成一句具体的事" onChange={(event) => setQuestion(event.target.value.slice(0, 300))} /></label><span className="btn g sm">{question.length}/300</span></div><div className="tools"><button className="btn p" type="button" disabled={shuffling || question.trim().length < 1} onClick={() => void draw()}>{shuffling ? '洗牌中' : '开始占卜'}</button><button className="btn g" type="button" onClick={() => void buyKey()}>购买解惑之钥 {PRICE ? formatYuan(PRICE.amountCents) : ''}</button></div>{note && <p className="note">{note}</p>}{buying && <p className="note">订单在登录后记下，牌不会提前算成已抽的付费牌。</p>}</section>
        <section className="panel"><div className="ptitle"><h2>选择牌阵</h2><span className="rt">解惑之钥 {keys} 枚 · 牌组 {DECK.length} 张</span></div><div className="g6">{SPREADS.map((item) => <button key={item.id} type="button" className={`card-s sp ${spread === item.id ? 'on' : ''}`} onClick={() => pickSpread(item.id)}><span className="spi"><SpreadMark id={item.id} /></span><b>{item.name}</b></button>)}</div></section>
        <section ref={slotRef} className={`panel ${flash ? 'on' : ''}`} aria-busy={shuffling}><div className="ptitle"><h2>{current.name}</h2><span className="rt">{keys} 枚钥匙 · {current.count} 张牌</span></div>{current.id === 'moon' && <p className="note">对称新月：顶端恐惧，左右分别是潜意识与显意识，直觉与遮蔽。</p>}{shuffling && <p className="note">正在洗牌。本次使用随机顺序。</p>}<div className="tarot-board-wrap" style={{ '--bw': layout.w, '--bh': layout.h } as CSSProperties}><div className="tarot-board-scaler"><div className="tarot-board" style={{ position: 'relative', width: layout.w, height: layout.h }}>{current.slots.map((slot,index) => { const point=layout.slots[index];const item=drawn[index];const turn=Boolean(point.turn);const width=turn ? layout.cardH*.72 : layout.cardW;const height=turn ? layout.cardW*.62 : layout.cardH;return <article key={slot} className={`card-s tarot-slot${turn ? ' turn' : ''}`} style={{ position:'absolute',left:point.x,top:point.y,width,height,transform:turn?'rotate(90deg)':undefined,opacity:item?1:.85 }}><b className="serif tarot-slot-name">{slot}</b><CardBack faceW={layout.faceW} faceH={layout.faceH} /><span className="tarot-card-name">{item ? `${item.card.name} · ${item.reversed ? '逆位' : '正位'}` : '待翻'}</span></article>; })}</div></div></div>{drawn.length > 0 && <><ReadingPanel reading={readTarot(drawn)} /><div className="tools"><button className="btn g sm" type="button" onClick={save}>保存到记录</button><button className="btn g sm" type="button" onClick={() => void copyText(shareText()).then(() => setNote('解读已复制，可以分享。'))}>复制分享</button></div></>}{saved.length > 0 && <details><summary>这台浏览器里的占卜记录</summary>{saved.slice(0,4).map((item) => <p key={item.slice(0,24)} className="note">{item.split('\n')[0]}</p>)}</details>}</section>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function SpreadMark({ id }: { id: SpreadId }) {
  const layout = TAROT_LAYOUT[id];
  return (
    <svg className="spread-fig" viewBox={`0 0 ${layout.w} ${layout.h}`} data-layout={id} aria-hidden="true">
      {layout.slots.map((slot, index) => {
        const width = slot.turn ? layout.cardH * 0.72 : layout.cardW;
        const height = slot.turn ? layout.cardW * 0.62 : layout.cardH;
        const x = slot.turn ? slot.x + (layout.cardW - width) / 2 : slot.x;
        const y = slot.turn ? slot.y + layout.faceH * 0.15 : slot.y;
        return (
          <rect
            key={index}
            data-i={index}
            data-x={slot.x}
            data-y={slot.y}
            x={x}
            y={y}
            width={width}
            height={height}
            rx="4"
            fill="#241428"
            stroke="#d4b06a"
          />
        );
      })}
    </svg>
  );
}

function CardBack({ faceW, faceH }: { faceW: number; faceH: number }) {
  return (
    <svg viewBox="0 0 80 120" className="card-art card-back" width={faceW} height={faceH} aria-hidden="true">
      <rect x="4" y="4" width="72" height="112" rx="6" fill="#1a1020" stroke="#d4b06a" />
      <rect x="10" y="10" width="60" height="100" rx="4" fill="none" stroke="#8a6a30" />
      <path d="M40 36l3 8h8l-6 5 2 8-7-4-7 4 2-8-6-5h8z" fill="none" stroke="#f0dca0" />
      <path d="M40 78c8 0 12 6 12 6s-4 8-12 8-12-8-12-8 4-6 12-6z" fill="none" stroke="#f0dca0" />
    </svg>
  );
}
