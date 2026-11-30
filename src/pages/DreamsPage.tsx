import { useMemo, useState } from 'react';
import { DREAMS, DREAM_CATEGORIES, searchDreams, type DreamCategory } from '../lib/dreams.ts';
import { dreamAction } from '../lib/read-advice.ts';

export function DreamsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DreamCategory | ''>('');
  const rows = useMemo(() => searchDreams(query, category || undefined).slice(0, 40), [query, category]);
  return (
    <div className="page stack">
      <p className="note">词条 {DREAMS.length} 条，检索只在这一页完成。多个词用空格分开，命中任一即列出。这是意象备忘，不是诊断。</p>
      <div className="row">
        <label className="field grow">
          关键词
          <input value={query} placeholder="例如 水 桥" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="field">
          分类
          <select value={category} onChange={(e) => setCategory(e.target.value as DreamCategory | '')}>
            <option value="">全部</option>
            {DREAM_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {rows.length === 0 && <p className="note">没有对上的词条，换一个更常见的物象。</p>}
      <ul className="dream-list">
        {rows.map((item) => (
          <li key={`${item.category}-${item.word}`}>
            <b className="serif">{item.word}</b>
            <span className="muted">{item.category}</span>
            <p>{item.text}</p>
            <p className="dream-act"><b>化解与趋避</b> {dreamAction(item.category)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
