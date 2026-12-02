import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';

const SHOTS = [
  ['光线', '均匀，不逆光，也不用闪光灯直打。'],
  ['角度', '正对镜头，手掌或面部摊平。'],
  ['背景', '素净浅底，少杂物。'],
  ['不遮挡', '纹路和五官都露出来，不戴厚重美颜。'],
] as const;

export function PalmPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'palm' | 'face'>('palm');
  const [hand, setHand] = useState<'左' | '右' | ''>('');
  const [fileName, setFileName] = useState('');
  const [image, setImage] = useState('');
  const [over, setOver] = useState(false);
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState('');
  const [reading, setReading] = useState('');
  const product = PRODUCTS.find((item) => item.id === (mode === 'palm' ? 'palm-report' : 'face-report'));

  function take(file: File | undefined) {
    setFileName(file?.name ?? '');
    setImage('');
    setReading('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNote('请放入图片。');
      return;
    }
    if (file.size > 900_000) {
      setNote('照片请小于 900KB，这次没有读入。');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(typeof reader.result === 'string' ? reader.result : '');
    reader.readAsDataURL(file);
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    take(event.dataTransfer.files?.[0]);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!consent || !image) return;
    const order = await accountRequest('/api/recharge/orders', {
      method: 'POST',
      body: JSON.stringify({ productId: product?.id, meta: mode === 'palm' ? `${hand || '未分'}手` : '面相' }),
    });
    const report = await accountRequest<{ ready: boolean; message?: string; text?: string }>('/api/palm/report', {
      method: 'POST',
      body: JSON.stringify({ mode, hand, image }),
    });
    const pay = order.ok ? '订单已记下，待支付。' : order.message;
    if (report.ok && report.data.ready && report.data.text) {
      setReading(report.data.text);
      setNote(pay);
      return;
    }
    setReading('');
    setNote(`${pay}${report.ok ? (report.data.message ?? '没有生成报告。') : '没有生成报告。'}`);
  }

  return (
    <div className="palm-page">
      <p className="palm-banner">测试中 · 图像解读尚未接通。这里不会把未接通的结果写成报告。</p>
      <div className="palm-layout">
        <form className="stack" onSubmit={(event) => void submit(event)}>
          <div className="choice-cards" role="tablist" aria-label="手相或面相">
            <button type="button" className={mode === 'palm' ? 'on' : ''} onClick={() => setMode('palm')}>
              <HandIcon side="右" />
              <b className="serif">手相</b>
              <small>看掌纹的传统说法</small>
            </button>
            <button type="button" className={mode === 'face' ? 'on' : ''} onClick={() => setMode('face')}>
              <FaceIcon />
              <b className="serif">面相</b>
              <small>看眉目轮廓的传统说法</small>
            </button>
          </div>
          {mode === 'palm' && (
            <fieldset className="choice-cards hands">
              <legend>看哪只手</legend>
              {(['左', '右'] as const).map((item) => (
                <button key={item} type="button" className={hand === item ? 'on' : ''} onClick={() => setHand(item)}>
                  <HandIcon side={item} />
                  <b className="serif">{item}手</b>
                  <small>{item === '左' ? '先天' : '后天'}</small>
                </button>
              ))}
            </fieldset>
          )}
          <section className="shot-card">
            <h2 className="serif">拍摄要求</h2>
            <ul>
              {SHOTS.map(([title, line]) => (
                <li key={title}>
                  <ShotIcon name={title} />
                  <span><b>{title}</b>{line}</span>
                </li>
              ))}
            </ul>
          </section>
          <div
            className={`drop-well ${over ? 'over' : ''} ${image ? 'has' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
          >
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => take(event.target.files?.[0])} />
            {image ? <img src={image} alt="已选照片预览" /> : <DropMark />}
            <p>{image ? fileName || '已读入一张照片' : '点击或拖入照片'}</p>
            <button className="btn line" type="button" onClick={() => fileRef.current?.click()}>{image ? '更换' : '选择照片'}</button>
          </div>
          <label className="check">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>我同意这张照片只用于这一次文化参考，不用于其他用途。</span>
          </label>
          <p className="note">现价 {product ? formatYuan(product.amountCents) : ''}。价目里没有另标原价，所以这里不画划线价。模型未接通时不会写出报告。</p>
          <button className="btn gold" type="submit" disabled={!consent || !image || (mode === 'palm' && !hand)}>支付并记下订单{product ? ` · ${formatYuan(product.amountCents)}` : ''}</button>
          {note && <p className="callout">{note}</p>}
        </form>
        <aside className="palm-stage">
          {reading ? (
            <article>
              <h2 className="serif">这次的说法</h2>
              <p>{reading}</p>
            </article>
          ) : (
            <div className="report-empty">
              <span className="seal" aria-hidden="true">相</span>
              <h2 className="serif">示例报告</h2>
              <p>虚位以待。接通之前，这一侧不放编造的掌纹或面相结论。</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function HandIcon({ side }: { side: '左' | '右' }) {
  const flip = side === '左' ? 'scale(-1,1) translate(-32,0)' : undefined;
  return (
    <svg viewBox="0 0 32 32" className="choice-icon" aria-hidden="true">
      <g transform={flip}>
        <path d="M11 14V7.5a1.5 1.5 0 0 1 3 0V13M14 13V6.2a1.5 1.5 0 0 1 3 0V13M17 13V7.2a1.5 1.5 0 0 1 3 0V15M20 15.2V11a1.5 1.5 0 0 1 3 0v6.2c0 4.2-2.6 8.8-8.2 8.8-4.6 0-7.8-3-7.8-7.2V12a1.5 1.5 0 0 1 3 0v2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function FaceIcon() {
  return (
    <svg viewBox="0 0 32 32" className="choice-icon" aria-hidden="true">
      <ellipse cx="16" cy="16" rx="8" ry="10" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M11 15h2M19 15h2M13 20c1.2 1 4.8 1 6 0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ShotIcon({ name }: { name: string }) {
  const d = name === '光线'
    ? 'M8 8l2 2M8 16h3M8 24l2-2M16 6v3M24 8l-2 2M24 16h-3M24 24l-2-2M16 26v-3M16 12a4 4 0 1 0 .1 0'
    : name === '角度'
      ? 'M8 24l8-14 8 14M12 24h8'
      : name === '背景'
        ? 'M6 10h20v14H6zM6 14l6 4 4-3 6 6'
        : 'M8 16h16M16 8v16';
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DropMark() {
  return (
    <svg viewBox="0 0 48 48" className="drop-mark" aria-hidden="true">
      <rect x="8" y="10" width="32" height="28" rx="3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 3" />
      <path d="M24 18v12M18 24h12" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
