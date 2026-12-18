import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SealMark } from '../components/SealMark.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';
import { playTone } from '../lib/sound.ts';
import { readLot } from '../lib/read-advice.ts';
import { BambooBarrel } from '../components/BambooBarrel.tsx';
import './lots.css';

const PRICE = PRODUCTS.find((item) => item.id === 'lot-extra');
const LOG = 'kuixiang-lot-log';

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [phase, setPhase] = useState<'idle' | 'shake' | 'fly' | 'open'>('idle');
  const [question, setQuestion] = useState('');
  const [note, setNote] = useState('');
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('lot', Date.now()));
  const [log, setLog] = useState<string[]>([]);
  const [lookup, setLookup] = useState('');
  const [lookupNote, setLookupNote] = useState('');
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    // 内容覆盖：优先读 D1，读不到回退内置签诗，页面不变。
    accountRequest<{ content: Record<string, string> }>('/api/content?prefix=lot.').then((r) => {
      if (r.ok && r.data.content) setOverrides(r.data.content);
    }).catch(() => { /* 回退内置 */ });
    try {
      const saved = JSON.parse(localStorage.getItem(LOG) ?? '[]') as string[];
      if (Array.isArray(saved)) setLog(saved);
    } catch { /* 空 */ }
  }, []);

  function finish(next: Lot) {
    setLot(next);
    setPhase('fly');
    const line = `第${next.id}签 · ${next.level} · ${question || '未写所问'}`;
    const rows = [line, ...log].slice(0, 12);
    setLog(rows);
    localStorage.setItem(LOG, JSON.stringify(rows));

  }

  useEffect(() => {
    if (phase !== 'open') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPhase('idle'); };
    window.addEventListener('keydown', onKey);
  return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [phase]);

  function openLot() {
    if (phase !== 'fly') return;
    playTone(587, 0.08);
    setPhase('open');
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
    window.setTimeout(() => finish(drawLot(Date.now())), reduce ? 0 : 1200);
  }

  const shown: Lot | null = lot ? {
    ...lot,
    poem: overrides[`lot.${lot.id}.poem`] ?? lot.poem,
    explain: overrides[`lot.${lot.id}.explain`] ?? lot.explain,
    work: overrides[`lot.${lot.id}.work`] ?? lot.work,
    wealth: overrides[`lot.${lot.id}.wealth`] ?? lot.wealth,
    marriage: overrides[`lot.${lot.id}.marriage`] ?? lot.marriage,
    health: overrides[`lot.${lot.id}.health`] ?? lot.health,
    travel: overrides[`lot.${lot.id}.travel`] ?? lot.travel,
  } : null;
  return (
    <div className="pg-lots">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>灵签</b></div><div className="tt"><h1>灵签</h1><SealMark char="签" /></div><div className="sub">有求必应灵签 · 摇签查阅，诗解在页</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div className="row">
          <section className="panel c1">
            <div className="ptitle"><h2>诚心求签</h2></div>
            <div className={`lot-stage is-${phase}`} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 40%,rgba(201,162,90,.18),transparent 60%)' }}><div className="lot-tag" aria-label="心诚则灵"><b>心诚则灵</b><span>先把事情说清楚，再摇</span></div><BambooBarrel shaking={phase === 'shake'} drawn={phase === 'fly' || phase === 'open'} />{phase === 'fly' && lot && <button className="lot-drawn-stick" type="button" onClick={openLot} aria-label={`第 ${lot.id} 签已弹出，点击这支签展开签诗`}><img className="lot-drawn-glow-img" src="/barrel/stick-glow.png" alt="" /><img className="lot-drawn-whole" src="/barrel/stick-whole.png" alt="" /><span className="lot-drawn-num" aria-hidden="true"><i>第</i><b>{lot.id}</b><i>签</i></span></button>}</div>
            <div className="f" style={{ marginTop: 8 }}><label>所问之事</label><div className="in"><input value={question} maxLength={80} placeholder="请输入您心中所问之事" onChange={(event) => setQuestion(event.target.value)} /></div></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 20 }}><button className="btn p wide" type="button" onClick={shake} disabled={phase === 'shake' || phase === 'fly'}>{phase === 'shake' ? '摇签中…' : phase === 'fly' ? '签已弹出 · 点签展开' : '开始摇签'}</button></div>
            <p className="note lot-note" style={{ margin: '12px 0 0' }}>{freeLeft ? `今日还可免费摇 1 支，共 ${LOTS.length} 支。` : `今日免费已用。下一支 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
            {note && <p className="callout">{note}</p>}
            {!freeLeft && <button className="btn g" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'lot-extra', meta: question }) }).then((result) => setNote(result.ok ? '再求一签的订单已记下，待支付。不会因此多摇一支。' : result.message))}>记下再求订单</button>}
            {phase === 'fly' && lot && <p className="lot-fly-hint serif">第 {lot.id} 签已升起 · 点这支签展开签诗</p>}
            {phase === 'open' && shown && createPortal(<div className="lot-modal-backdrop" role="presentation" onClick={() => setPhase('idle')}><article className="card-s lot-face is-open lot-modal" role="dialog" aria-modal="true" aria-label={`第 ${shown.id} 签签诗`} onClick={(e) => e.stopPropagation()} data-lot={shown.id}><div className="ptitle"><h2>第 {shown.id} 签 <span className="result-badge"><i>签</i>{shown.level}</span></h2><SealMark char="签" /></div><div className="lot-poem-card"><div className="lot-poem-vert"><span className="lot-poem-title">第<span className="lot-num">{shown.id}</span>签</span>{shown.poem.split('。').filter(Boolean).map((line) => <span key={line}>{line}</span>)}<span className="lot-poem-seal">{shown.level}</span></div></div><p>{shown.explain}</p><div className="g2 lot-facts"><p><b>事业</b> {shown.work}</p><p><b>财运</b> {shown.wealth}</p><p><b>婚姻</b> {shown.marriage}</p><p><b>健康</b> {shown.health}</p><p><b>出行</b> {shown.travel}</p></div><ReadingPanel reading={readLot(shown)} /><button className="btn g" type="button" onClick={() => setPhase('idle')}>收起</button><button className="lot-modal-close" type="button" aria-label="关闭签诗" onClick={() => setPhase('idle')}>×</button></article></div>, document.body)}
          </section>
          <aside style={{ width: 340, flex: 'none', display: 'flex', flexDirection: 'column', gap: 24 }}>
            <section className="panel lots-log-panel" style={{ flex: 1 }}><div className="ptitle"><h2>求签记录</h2></div>{log.length === 0 ? <div className="empty" style={{ padding: '24px 16px' }}>还没有摇过。<br />摇过的签留在这台浏览器里。</div> : log.map((item, index) => <p className="note" key={`${item}-${index}`}>{item}</p>)}</section>
            <section className="panel"><div className="ptitle"><h2>按签号查阅</h2></div><div className="frow"><label className="f"><input className="in" type="number" min={1} max={LOTS.length} placeholder={`第 1 – ${LOTS.length} 签`} value={lookup} onChange={(event) => setLookup(event.target.value)} /></label><button className="btn g" type="button" onClick={() => { const found = lotById(Number(lookup)); if (found) { setLookupNote(''); setLot(found); setPhase('open'); } else setLookupNote(`签号要在 1 – ${LOTS.length} 之间。`); }}>查阅</button></div>{lookupNote && <p className="callout">{lookupNote}</p>}</section>
          </aside>
        </div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
