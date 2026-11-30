import { useState } from 'react';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [shaking, setShaking] = useState(false);
  const [number, setNumber] = useState('1');

  function shake() {
    setShaking(true);
    window.setTimeout(() => {
      setLot(drawLot(Date.now()));
      setShaking(false);
    }, 700);
  }

  function lookup() {
    setLot(lotById(Number(number)) ?? null);
  }

  return (
    <div className="page stack">
      <p className="note">共 {LOTS.length} 支签，诗与解均为本站原文。摇签或按号查阅，结果只留在这一页。</p>
      <div className="row">
        <button className={`btn ${shaking ? 'shake' : ''}`} onClick={shake}>摇签</button>
        <label className="field">
          签号
          <input type="number" min={1} max={LOTS.length} value={number} onChange={(e) => setNumber(e.target.value)} />
        </label>
        <button className="btn line" onClick={lookup}>查阅</button>
      </div>
      {lot ? (
        <article className="panel stack">
          <h2 className="serif">第 {lot.id} 签 · {lot.level}</h2>
          <p className="serif poem">{lot.poem}</p>
          <p>{lot.explain}</p>
          <dl className="kv">
            <dt>事业</dt><dd>{lot.work}</dd>
            <dt>财运</dt><dd>{lot.wealth}</dd>
            <dt>婚姻</dt><dd>{lot.marriage}</dd>
            <dt>健康</dt><dd>{lot.health}</dd>
            <dt>出行</dt><dd>{lot.travel}</dd>
          </dl>
        </article>
      ) : <p className="note">还没有抽出签。</p>}
    </div>
  );
}
