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
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>塔罗</b></div><div className="tt"><h1>塔罗</h1><SealMark char="牌" /></div><div className="sub">看这组牌指向哪一件事</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel"><div className="ptitle"><h2>要问的事</h2></div><div className="frow"><label className="f">写下具体问题<input className="in" maxLength={300} value={question} placeholder="写成一句具体的事" onChange={(event) => setQuestion(event.target.value.slice(0, 300))} /></label><span className="btn g sm">{question.length}/300</span></div><div className="tools"><button className="btn p" type="button" disabled={shuffling || question.trim().length < 1} onClick={() => void draw()}>{shuffling ? '洗牌中' : '开始占卜'}</button><button className="btn g" type="button" onClick={() => void buyKey()}>购买解惑之钥 {PRICE ? formatYuan(PRICE.amountCents) : ''}</button></div>{question.trim().length < 1 && <p className="note">先写下要问的事，再开始占卜。</p>}{note && <p className="note">{note}</p>}{buying && <p className="note">订单在登录后记下，牌不会提前算成已抽的付费牌。</p>}</section>
        <section className="panel"><div className="ptitle"><h2>选择牌阵</h2><span className="rt">解惑之钥 {keys} 枚 · 牌组 {DECK.length} 张</span></div><div className="g6">{SPREADS.map((item) => <button key={item.id} type="button" className={`card-s sp ${spread === item.id ? 'on' : ''}`} onClick={() => pickSpread(item.id)}><span className="spi"><SpreadMark id={item.id} /></span><b>{item.name}</b></button>)}</div></section>
        <section ref={slotRef} className={`panel ${flash ? 'on' : ''}`} aria-busy={shuffling}><div className="ptitle"><h2>{current.name}</h2><span className="rt">{keys} 枚钥匙 · {current.count} 张牌</span></div>{current.id === 'moon' && <p className="note">对称新月：顶端恐惧，左右分别是潜意识与显意识，直觉与遮蔽。</p>}{shuffling && <p className="note">正在洗牌。本次使用随机顺序。</p>}<div className="tarot-board-wrap" style={{ '--bw': layout.w, '--bh': layout.h } as CSSProperties}><div className="tarot-board-scaler"><div className="tarot-board" style={{ position: 'relative', width: layout.w, height: layout.h }}>{current.slots.map((slot,index) => { const point=layout.slots[index];const item=drawn[index];const turn=Boolean(point.turn);const width=turn ? layout.cardH*.72 : layout.cardW;const height=turn ? layout.cardW*.62 : layout.cardH;return <article key={slot} className={`card-s tarot-slot${turn ? ' turn' : ''}`} style={{ position:'absolute',left:point.x,top:point.y,width,height,transform:turn?'rotate(90deg)':undefined,opacity:item?1:.85 }}><b className="serif tarot-slot-name">{slot}</b><CardBack faceW={layout.faceW} faceH={layout.faceH} /><span className="tarot-card-name">{item ? `${item.card.name} · ${item.reversed ? '逆位' : '正位'}` : '待翻'}</span></article>; })}</div></div></div>{drawn.length > 0 && <><ReadingPanel reading={readTarot(drawn)} /><div className="tools"><button className="btn g sm" type="button" onClick={save}>保存到记录</button><button className="btn g sm" type="button" onClick={() => void copyText(shareText()).then(() => setNote('解读已复制，可以分享。'))}>复制分享</button></div></>}{saved.length > 0 && <details><summary>这台浏览器里的占卜记录</summary>{saved.slice(0,4).map((item) => <p key={item.slice(0,24)} className="note">{item.split('\n')[0]}</p>)}</details>}</section>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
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
      <defs>
        <linearGradient id="tarot-back-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3a2050" /><stop offset=".55" stopColor="#241233" /><stop offset="1" stopColor="#160a24" />
        </linearGradient>
        <radialGradient id="tarot-back-halo" cx="50%" cy="42%" r="55%">
          <stop offset="0" stopColor="#e9cf8e" stopOpacity=".28" /><stop offset="1" stopColor="#e9cf8e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="3" y="3" width="74" height="114" rx="7" fill="url(#tarot-back-g)" stroke="#e3c98d" strokeWidth="1.6" />
      <rect x="7.5" y="7.5" width="65" height="105" rx="5" fill="none" stroke="#c9a25a" strokeWidth=".8" opacity=".8" />
      <rect x="11" y="11" width="58" height="98" rx="4" fill="url(#tarot-back-halo)" stroke="#8a652c" strokeWidth=".6" opacity=".9" />
      <circle cx="40" cy="52" r="17" fill="none" stroke="#e3c98d" strokeWidth=".9" opacity=".85" />
      <path d="M48 40a13 13 0 1 0 6 20 10.5 10.5 0 1 1-6-20z" fill="#e9cf8e" opacity=".92" />
      <path d="M40 26l1.7 4.6L46 32l-4.3 1.4L40 38l-1.7-4.6L34 32l4.3-1.4z" fill="#fff3d6" />
      <circle cx="24" cy="40" r="1.3" fill="#f0dca0" /><circle cx="57" cy="36" r="1.1" fill="#f0dca0" />
      <circle cx="26" cy="68" r="1" fill="#f0dca0" opacity=".8" /><circle cx="55" cy="70" r="1.3" fill="#f0dca0" opacity=".8" />
      <path d="M22 92h36M28 97h24" stroke="#c9a25a" strokeWidth=".8" opacity=".75" />
      <path d="M40 84l2.4 3.4L40 90.8l-2.4-3.4z" fill="#e3c98d" />
    </svg>
  );
}
