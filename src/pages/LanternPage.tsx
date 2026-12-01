import { useEffect, useState } from 'react';

const KEY = 'kuixiang-lantern';

export function LanternPage() {
  const [wish, setWish] = useState('');
  const [lit, setLit] = useState('');
  useEffect(() => {
    setLit(localStorage.getItem(KEY) ?? '');
  }, []);
  function light() {
    const text = wish.trim();
    if (!text) return;
    localStorage.setItem(KEY, text);
    setLit(text);
    setWish('');
  }
  function clear() {
    localStorage.removeItem(KEY);
    setLit('');
  }
  return (
    <div className="lantern-page">
      <div className={lit ? 'flame is-on' : 'flame'} aria-hidden="true" />
      <div className="prose">
        <p>写下一句心愿。灯只留在这台浏览器里，不上传，不收费，也不代替任何法事。</p>
        {lit && <p className="serif lantern-wish">「{lit}」</p>}
        <label className="field">心愿
          <textarea rows={3} value={wish} onChange={(event) => setWish(event.target.value)} maxLength={80} />
        </label>
        <div className="row">
          <button className="btn" type="button" onClick={light} disabled={wish.trim().length === 0}>点亮</button>
          {lit && <button className="btn line" type="button" onClick={clear}>擦掉</button>}
        </div>
      </div>
    </div>
  );
}
