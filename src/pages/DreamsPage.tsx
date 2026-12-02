import { useMemo, useState } from 'react';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { DREAMS, DREAM_CATEGORIES, searchDreams, type DreamCategory, type DreamEntry } from '../lib/dreams.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { accountRequest } from '../lib/account-client.ts';
import { dreamAction, dreamModern } from '../lib/read-advice.ts';

const PRICE = PRODUCTS.find((item) => item.id === 'dream-extra');

export function DreamsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DreamCategory | ''>('');
  const [opened, setOpened] = useState<DreamEntry | null>(null);
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('dream', Date.now()));
  const [note, setNote] = useState('');
  const rows = useMemo(() => searchDreams(query, category || undefined).slice(0, 40), [query, category]);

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
    <div className="page stack">
      <p className="note">词条 {DREAMS.length} 条。分类和搜索只是筛选，不会用掉今天的免费次数。要看一条，请点「看这条」。</p>
      <p className="note">以下内容是文化意象和心理备忘，不是医疗诊断，也不能代替咨询。</p>
      <div className="dream-ask">
        <label className="field grow">
          梦里看见什么
          <textarea value={query} rows={3} placeholder="例如 水 桥" onChange={(event) => { setQuery(event.target.value); setOpened(null); }} />
        </label>
        <button className="btn cinnabar" type="button" onClick={() => {
          const first = rows[0];
          if (first) openEntry(first);
        }}>立即解梦</button>
      </div>
      <p className="note">{freeLeft ? '今日还可免费解梦 1 次。' : `今日免费已用。下一次 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
      <div className="dream-cats">
        {DREAM_CATEGORIES.map((item) => (
          <button key={item} type="button" className={category === item ? 'on' : ''} onClick={() => chooseCategory(category === item ? '' : item)}>{item}</button>
        ))}
      </div>
      <h2 className="serif">热门梦境</h2>
      <div className="row">
        {DREAMS.slice(0, 12).map((item) => (
          <button key={`${item.category}-${item.word}`} className="btn line" type="button" onClick={() => openEntry(item)}>{item.word}</button>
        ))}
      </div>
      {note && <p className="callout">{note}</p>}
      {rows.length === 0 && <p className="note">没有对上的词条，换一个更常见的物象。</p>}
      <ul className="dream-list">
        {rows.map((item) => {
          const on = opened?.word === item.word && opened.category === item.category;
          return (
            <li key={`${item.category}-${item.word}`}>
              <b className="serif">{item.word}</b>
              <span className="muted">{item.category}</span>
              <button className="btn line" type="button" onClick={() => openEntry(item)}>看这条</button>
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
      {!freeLeft && <button className="btn" type="button" onClick={() => void orderExtra()}>记下续看订单</button>}
    </div>
  );
}
