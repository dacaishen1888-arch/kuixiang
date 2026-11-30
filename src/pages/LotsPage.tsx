import { useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';
import { readLot } from '../lib/read-advice.ts';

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
    <div className="lot-layout">
      <section className="panel stack">
        <h2 className="serif">求签</h2>
        <p className="note">共 {LOTS.length} 支签，诗与解都写在本机。摇一支，或按号查阅。结果只留在这一页。</p>
        <button className={`btn ${shaking ? 'shake' : ''}`} onClick={shake} disabled={shaking}>{shaking ? '摇动中' : '摇签'}</button>
        <label className="field">
          签号
          <input type="number" min={1} max={LOTS.length} value={number} onChange={(e) => setNumber(e.target.value)} />
        </label>
        <button className="btn line" onClick={lookup}>查阅</button>
      </section>
      <article className={`slip ${shaking ? 'shake' : ''}`}>
        {lot ? (
          <>
            <div className="slip-head">
              <div>
                <div className="date-y">第 {lot.id} 签</div>
                <h2 className="serif date-md">{lot.level}</h2>
              </div>
              <div className="seal serif">灵签</div>
            </div>
            <p className="serif poem">{lot.poem}</p>
            <p>{lot.explain}</p>
            <div className="lot-facts">
              <p><b>事业</b>{lot.work}</p>
              <p><b>财运</b>{lot.wealth}</p>
              <p><b>婚姻</b>{lot.marriage}</p>
              <p><b>健康</b>{lot.health}</p>
              <p><b>出行</b>{lot.travel}</p>
            </div>
          </>
        ) : (
          <div className="slip-wait">
            <div className="seal serif">签</div>
            <h2 className="serif">尚未摇签</h2>
            <p>摇签之后，诗、解说和事业、财运、婚姻、健康、出行写在这张签上。</p>
          </div>
        )}
      </article>
      {lot && <ReadingPanel reading={readLot(lot)} />}
    </div>
  );
}
