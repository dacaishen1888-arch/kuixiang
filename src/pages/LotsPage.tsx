import { useEffect, useState } from 'react';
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
    window.setTimeout(() => {
      if (!reduce) setPhase('open');
      const result = document.querySelector('.lot-face');
      if (!result) return;
      const box = result.getBoundingClientRect();
      if (box.top >= 80 && box.bottom <= window.innerHeight) return;
      result.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }, reduce ? 0 : 1200);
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
    <div className="pg-lots">
      <header className="ph"><div className="bc">首页 · <b>灵签</b></div><div className="tt"><h1>灵签</h1><div className="seal">签</div></div><div className="sub">有求必应灵签 · 摇签查阅，诗解在页</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div className="row">
          <section className="panel c1">
            <div className="ptitle"><h2>诚心求签</h2></div>
            <div style={{ position: 'relative', height: 520, borderRadius: 10, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 40%,rgba(201,162,90,.18),transparent 60%)' }}><BambooBarrel shaking={phase === 'shake'} drawn={phase === 'fly' || phase === 'open'} /></div>
            <div className="f" style={{ marginTop: 8 }}><label>所问之事</label><div className="in"><input value={question} maxLength={80} placeholder="请输入您心中所问之事" onChange={(event) => setQuestion(event.target.value)} /></div></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 20 }}><button className="btn p wide" type="button" onClick={shake} disabled={phase === 'shake' || phase === 'fly'}>{phase === 'shake' ? '摇签中' : '开始摇签'}</button></div>
            <p className="note lot-note" style={{ margin: '12px 0 0' }}>{freeLeft ? `今日还可免费摇 1 支，共 ${LOTS.length} 支。` : `今日免费已用。下一支 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
            {note && <p className="callout">{note}</p>}
            {!freeLeft && <button className="btn g" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'lot-extra', meta: question }) }).then((result) => setNote(result.ok ? '再求一签的订单已记下，待支付。不会因此多摇一支。' : result.message))}>记下再求订单</button>}
            {(phase === 'fly' || phase === 'open') && lot && <article className={`card-s lot-face ${phase === 'open' ? 'is-open' : ''}`} data-lot={lot.id}><div className="ptitle"><h2>第 {lot.id} 签 · {lot.level}</h2><span className="seal">签</span></div>{phase === 'fly' ? <p className="serif">第 {lot.id} 签</p> : <><p className="serif poem">{lot.poem}</p><p>{lot.explain}</p><div className="g2 lot-facts"><p><b>事业</b> {lot.work}</p><p><b>财运</b> {lot.wealth}</p><p><b>婚姻</b> {lot.marriage}</p><p><b>健康</b> {lot.health}</p><p><b>出行</b> {lot.travel}</p></div><ReadingPanel reading={readLot(lot)} /><button className="btn g" type="button" onClick={() => setPhase('idle')}>收起</button></>}</article>}
          </section>
          <aside style={{ width: 340, flex: 'none', display: 'flex', flexDirection: 'column', gap: 24 }}>
            <section className="panel"><div className="ptitle"><h2>心诚则灵</h2></div><p style={{ margin: 0, fontSize: 14, lineHeight: 1.9 }}>先把事情说清楚，再摇。签文写在这一页。</p></section>
            <section className="panel lots-log-panel" style={{ flex: 1 }}><div className="ptitle"><h2>求签记录</h2></div>{log.length === 0 ? <div className="empty" style={{ padding: '24px 16px' }}>还没有摇过。<br />摇过的签留在这台浏览器里。</div> : log.map((item, index) => <p className="note" key={`${item}-${index}`}>{item}</p>)}</section>
            <section className="panel"><div className="ptitle"><h2>按签号查阅</h2></div><div className="frow"><label className="f"><input className="in" type="number" min={1} max={LOTS.length} placeholder={`第 1 – ${LOTS.length} 签`} value={lookup} onChange={(event) => setLookup(event.target.value)} /></label><button className="btn g" type="button" onClick={() => { const found = lotById(Number(lookup)); if (found) { setLot(found); setPhase('open'); } }}>查阅</button></div></section>
          </aside>
        </div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
