import { useState } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { allowanceFree, consumeAllowance } from '../lib/allowance.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { LOTS, drawLot, lotById, type Lot } from '../lib/lots.ts';
import { playTone } from '../lib/sound.ts';
import { readLot } from '../lib/read-advice.ts';

const PRICE = PRODUCTS.find((item) => item.id === 'lot-extra');

export function LotsPage() {
  const [lot, setLot] = useState<Lot | null>(null);
  const [shaking, setShaking] = useState(false);
  const [number, setNumber] = useState('1');
  const [freeLeft, setFreeLeft] = useState(() => allowanceFree('lot', Date.now()));
  const [note, setNote] = useState('');
  const [question, setQuestion] = useState('');

  function shake() {
    if (!consumeAllowance('lot', Date.now())) {
      setNote(`今日免费求签已用。再求一支是 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。按号查阅不占这次免费。`);
      return;
    }
    setFreeLeft(false);
    setNote('');
    setShaking(true);
    playTone(392, 0.08);
    window.setTimeout(() => playTone(523, 0.16), 500);
    window.setTimeout(() => {
      setLot(drawLot(Date.now()));
      setShaking(false);
    }, 700);
  }

  function lookup() {
    setLot(lotById(Number(number)) ?? null);
  }

  return (
    <div className="lot-layout lot-stage">
      <p className="lot-watermark" aria-hidden="true">签</p>
      <p className="lot-vert">灵心诚则签有所指。所问只留在这一页。</p>
      <section className={`panel stack ${shaking ? 'is-shake' : ''}`}>
        <p className="lot-pill">{freeLeft ? '每日免费摇签 1/1' : '今日免费已用'} · 解签 {PRICE ? formatYuan(PRICE.amountCents) : ''}</p>
        <h2 className="serif">求签</h2>
        <label className="field">心中所问
          <input value={question} maxLength={80} placeholder="请输入您心中所问之事" onChange={(event) => setQuestion(event.target.value)} />
        </label>
        <div className="lot-tube" aria-hidden="true"><b>签</b><small>有求必应</small></div>
        <p className="note">共 {LOTS.length} 支签。摇签每天免费一次，要点下面的按钮才会用掉。按号查阅不占次数。</p>
        <p className="note">{freeLeft ? '今日还可免费摇 1 支。' : `今日免费已用。下一支 ${PRICE ? formatYuan(PRICE.amountCents) : ''}。`}</p>
        {note && <p className="callout">{note}</p>}
        <button className={`btn gold ${shaking ? 'shake' : ''}`} onClick={shake} disabled={shaking}>{shaking ? '摇动中' : '开始摇签'}</button>
        {!freeLeft && <button className="btn line" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'lot-extra' }) }).then((result) => setNote(result.ok ? '再求一签的订单已记下，待支付。不会因此多摇一支。' : result.message))}>记下再求订单</button>}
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
