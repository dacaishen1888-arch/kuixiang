import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import './palm.css';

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
    <div className="pg-palm">
      <div className="nav" aria-hidden="true" />
      <header className="ph"><div className="bc">首页 · <b>相术</b></div><div className="tt"><h1>相术</h1><div className="seal">相</div></div><div className="sub">手相或面相，报告另计 · 测试中</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <div className="row">
        <form className="stack c1 palm-form" onSubmit={(event) => void submit(event)}>
          <div className="g2 palm-mode" role="tablist" aria-label="手相或面相">
            <button type="button" className={`panel ${mode === 'palm' ? 'onf' : ''}`} onClick={() => setMode('palm')}><b>手相</b><small>看掌纹的传统说法</small></button>
            <button type="button" className={`panel ${mode === 'face' ? 'onf' : ''}`} onClick={() => setMode('face')}><b>面相</b><small>看眉目轮廓的传统说法</small></button>
          </div>
          {mode === 'palm' && (
            <section className="panel"><div className="ptitle"><h2>看哪只手</h2></div><div className="g2 palm-hands">{(['左', '右'] as const).map((item) => <button key={item} type="button" className={`card-s ${hand === item ? 'onf' : ''}`} onClick={() => setHand(item)}><span className="muted">{item === '左' ? '先天' : '后天'}</span><b>{item}手</b><small>{item === '左' ? '先天' : '后天'}</small></button>)}</div></section>
          )}
          <section className="shot-card panel">
            <h2 className="serif">拍摄要求</h2>
            <ul>
              {SHOTS.map(([title, line], index) => (
                <li key={title}>
                  <span className="gold palm-shot-num">{index + 1}</span>
                  <span><b>{title === '光线' ? '光线均匀' : title === '角度' ? '角度正对' : title === '背景' ? '背景素净' : title}</b><span>{line}</span></span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel">
          <h2 className="serif">上传照片</h2>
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
          </section>
        </form>
        <aside className="panel palm-stage">
          {reading ? (
            <article>
              <h2 className="serif">这次的说法</h2>
              <p>{reading}</p>
            </article>
          ) : (
            <div className="report-empty">
              <div className="ptitle"><h2>示例报告</h2></div>
              <span className="seal palm-report-seal" aria-hidden="true">相</span>
              <div className="empty">虚位以待。<br />接通之前，这一侧不放编造的掌纹或面相结论。</div>
            </div>
          )}
        </aside>
      </div>
      </main>
      <footer className="foot"><span>揆象 · 相由心生，言行有迹</span><span>本地处理 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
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
