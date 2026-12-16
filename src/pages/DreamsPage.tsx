import { useMemo, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { DREAMS, DREAM_CATEGORIES, searchDreams, type DreamCategory, type DreamEntry } from '../lib/dreams.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { accountRequest } from '../lib/account-client.ts';
import { dreamAction, dreamModern } from '../lib/read-advice.ts';
import './dreams.css';

const PRICE = PRODUCTS.find((item) => item.id === 'dream-extra');
const SAMPLES = ['水', '桥', '蛇', '坠落', '牙齿', '飞翔'];
const CAT_LINE: Record<string, string> = {
  人物: '梦见的人',
  动物: '梦见的兽',
  自然: '水火风雨',
  物品: '用过的物件',
  行为: '正在做的事',
  场所: '到过的地方',
};

export function DreamsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DreamCategory | ''>('');
  const [opened, setOpened] = useState<DreamEntry | null>(null);
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('dream', Date.now()));
  const [note, setNote] = useState('');
  const hot = DREAMS.slice(0, 8);
  const rows = useMemo(() => {
    let found = searchDreams(query, category || undefined);
    if (!found.length && query.trim().length > 1) {
      found = DREAMS.filter((item) => (!category || item.category === category) && query.includes(item.word));
    }
    const list = !query && !category
      ? found.filter((item) => !hot.some((chip) => chip.word === item.word && chip.category === item.category))
      : found;
    return list.slice(0, 24);
  }, [query, category, hot]);

  function chooseCategory(next: DreamCategory | '') {
    setCategory(next);
    setOpened(null);
  }

  function openEntry(item: DreamEntry) {
    setNote('');
    if (opened?.word === item.word && opened.category === item.category) return;
    if (allowanceFree('dream', Date.now())) {
      if (!consumeAllowance('dream', Date.now())) return;
      setFreeLeft(false);
      setOpened(item);
      return;
    }
    setOpened(null);
    setNote(`今日免费已用。再看一条是 ${PRICE ? formatYuan(PRICE.amountCents) : ''}，需要你确认后单独下单，点分类不会扣次数。`);
  }

  async function orderExtra() {
    const result = await accountRequest('/api/recharge/orders', {
      method: 'POST',
      body: JSON.stringify({ productId: 'dream-extra', meta: opened?.word ?? query }),
    });
    setNote(result.ok ? '续看订单已记下，待支付。支付通道未接通，不会多给出一条。' : result.message);
  }

  return (
    <div className="pg-dreams">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>解梦</b></div><div className="tt"><h1>解梦</h1><SealMark char="梦" /></div><div className="sub">查一个物象通常怎么理解</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <div className="stack">
      <form className="panel" onSubmit={(event) => { event.preventDefault(); if (!query.trim()) { setNote('先写下梦里看见的物象，例如水、桥、蛇。'); return; } const first = rows[0]; if (first) { openEntry(first); window.setTimeout(() => document.querySelector('.dream-result')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); } else setNote('没有对上的词条，换一个更常见的物象。'); }}>
        <div className="ptitle"><h2>梦里看见什么</h2></div>
        <div className="dream-input-wrap"><textarea className="in ta dream-input" value={query} maxLength={80} rows={4} placeholder="写成你看见的物象，例如水、桥、蛇" onChange={(event) => { setQuery(event.target.value.slice(0, 80)); setOpened(null); }} /><span className="u dream-counter">{query.length}/80</span><button className="btn p dream-submit" type="submit"><span>立即</span><span>解梦</span></button></div>
        <div className="dream-submit-row">
          <div className="pills">
            {SAMPLES.map((word) => (
              <button key={word} type="button" className={`pill ${query === word ? 'on' : ''}`} onClick={() => { setQuery(word); setOpened(null); }}>{word}</button>
            ))}
          </div>
        </div>
        <p className="note dream-meta">词条 {DREAMS.length} 条 · {freeLeft ? '今日还可免费解梦 1 次' : `今日免费已用，下次 ${PRICE ? formatYuan(PRICE.amountCents) : ''}`}。文化意象，不是诊断。</p>
        {note && <p className="callout">{note}</p>}
      </form>
      <section className="panel">
      <div className="ptitle"><h2>按类查梦</h2></div>
      <div className="g6 dream-cats">
        {DREAM_CATEGORIES.map((item) => {
          const sample = DREAMS.find((entry) => entry.category === item);
          return (
            <button key={item} type="button" className={`card-s dream-category ${category === item ? 'onf' : ''}`} onClick={() => chooseCategory(category === item ? '' : item)}>
              <CatIcon name={item} /><div className="hd dream-category-name">{item}</div>
              <div className="dream-category-line">{CAT_LINE[item]}</div>
              <div className="note dream-category-example">例：{sample?.word ?? ''}</div>
            </button>
          );
        })}
      </div>
      </section>
      {opened && (
        <article className="dream-result panel">
          <h2 className="serif">{opened.word} <span className="result-badge"><i>梦</i>{opened.category}</span></h2>
          <p><b>传统说法</b> {opened.text}</p>
          <p><b>心理层面</b> {dreamModern(opened.category)}</p>
          <p><b>可以怎么做</b> {dreamAction(opened.category)}</p>
        </article>
      )}
      <section className="panel">
      <div className="ptitle"><h2>热门梦境</h2></div>
      <div className="pills">
        {hot.map((item) => (
          <button key={`${item.category}-${item.word}`} className={`pill ${opened?.word === item.word ? 'on' : ''}`} type="button" onClick={() => openEntry(item)}>{item.word}</button>
        ))}
      </div>
      
      {rows.length === 0 && <p className="note">没有对上的词条，换一个更常见的物象。</p>}
      <ul className="g2 dream-list">
        {rows.map((item) => {
          const on = opened?.word === item.word && opened.category === item.category;
          return (
            <li key={`${item.category}-${item.word}`} className="dr">
              <div className="dream-row-copy">
                <div className="hd dream-row-title">{item.word}</div>
                <div className="note">{item.text}</div>
              </div>
              <button className="btn g sm" type="button" onClick={() => openEntry(item)}>查看</button>
              {on && (
                <div className="stack">
                  <p><b>传统说法</b> {item.text}</p>
                  <p><b>心理层面</b> {dreamModern(item.category)}</p>
                  <p className="dream-act"><b>可以怎么做</b> {dreamAction(item.category)}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!freeLeft && <button className="btn gold" type="button" onClick={() => void orderExtra()}>记下续看订单</button>}
      </section>
      </div>
      </main>
      <footer className="foot"><span>揆象 · 梦境是心念的回声</span><span>本地检索 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function CatIcon({ name }: { name: string }) {
  const d = name === '人物' ? 'M8 22c1-4 4-6 8-6s7 2 8 6M16 8a3 3 0 1 0 .1 0'
    : name === '动物' ? 'M8 18c0-4 3-6 8-6s8 2 8 6c0 3-3 6-8 6s-8-3-8-6M10 12l-2-4M22 12l2-4'
    : name === '自然' ? 'M16 22V8M8 16h16M12 12c2-4 8-4 8 0'
    : name === '物品' ? 'M8 12h16v10H8zM12 12V9h8v3'
    : name === '行为' ? 'M8 18c4-8 12-8 16 0M10 14h12'
    : 'M8 20V10l8-4 8 4v10';
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
