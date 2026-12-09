import { useEffect, useState } from 'react';

const KEY = 'kuixiang-lantern';

export function LanternPage() {
  const [wish, setWish] = useState('');
  const [name, setName] = useState('');
  const [lit, setLit] = useState('');
  useEffect(() => { setLit(localStorage.getItem(KEY) ?? ''); }, []);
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
      <aside className="shrine">
        <h2 className="serif">万华神龛</h2>
        <div className={lit ? 'flame is-on' : 'flame'} aria-hidden="true" />
        <p>{lit ? `「${lit}」` : '按葵花排列。名字按各自的展示设置。未支付的灯不上榜。'}</p>
      </aside>
      <section className="lantern-main">
        <h2 className="serif">为家人祈福</h2>
        <p className="note">写给谁、点多久，未支付不会点亮。灯只留在这台浏览器里。</p>
        {lit && <p className="serif lantern-wish">「{lit}」</p>}
        <div className="lantern-fields">
          <label className="field">给谁祈福
            <input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="field">心愿
            <textarea rows={3} value={wish} onChange={(event) => setWish(event.target.value)} maxLength={80} />
          </label>
        </div>
        <div className="row">
          <button className="btn gold" type="button" onClick={light} disabled={wish.trim().length === 0}>记下这一愿</button>
          {lit && <button className="btn line" type="button" onClick={clear}>擦掉</button>}
        </div>
      </section>
    </div>
  );
}
