import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { SealMark } from '../components/SealMark.tsx';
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
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>相术</b></div><div className="tt"><h1>相术</h1><SealMark char="相" /></div><div className="sub">手相或面相，报告另计 · 测试中</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <div className="row">
        <form className="stack c1 palm-form" onSubmit={(event) => void submit(event)}>
          <div className="g2 palm-mode" role="tablist" aria-label="手相或面相">
            <button type="button" className={`panel palm-pick ${mode === 'palm' ? 'onf' : ''}`} onClick={() => setMode('palm')}><HandMark side="右" /><b>手相</b><small>看掌纹的传统说法</small></button>
            <button type="button" className={`panel palm-pick ${mode === 'face' ? 'onf' : ''}`} onClick={() => setMode('face')}><FaceMark /><b>面相</b><small>看眉目轮廓的传统说法</small></button>
          </div>
          {mode === 'palm' && (
            <section className="panel"><div className="ptitle"><h2>看哪只手</h2></div><div className="g2 palm-hands">{(['左', '右'] as const).map((item) => <button key={item} type="button" className={`card-s palm-pick ${hand === item ? 'onf' : ''}`} onClick={() => setHand(item)}><span className="muted">{item === '左' ? '先天' : '后天'}</span><HandMark side={item} small /><b>{item}手</b><small>{item === '左' ? '先天' : '后天'}</small></button>)}</div></section>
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
            className={`drop ${over ? 'over' : ''} ${image ? 'has' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={onDrop}
          >
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => take(event.target.files?.[0])} />
            {image ? <img src={image} alt="已选照片预览" /> : <><DropMark /><span>点击或拖入照片</span></>}
            {image && <span>{fileName || '已读入一张照片'}</span>}
            <button className="btn g sm" type="button" onClick={() => fileRef.current?.click()}>{image ? '更换' : '选择照片'}</button>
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
              <SealMark char="相" />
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
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 28V10m-7 7 7-7 7 7" fill="none" stroke="#c9a25a" strokeWidth="1.5" />
      <path d="M6 26v6h28v-6" fill="none" stroke="#c9a25a" strokeWidth="1.5" />
    </svg>
  );
}

/* 金色线描：手掌（掌纹三线）/ 面部轮廓，左手拇指在左、右手拇指在右。纯装饰，aria-hidden。 */
function HandMark({ side, small = false }: { side: '左' | '右'; small?: boolean }) {
  return (
    <svg className={`palm-art${small ? ' palm-art-sm' : ''}`} viewBox="0 0 120 140" aria-hidden="true" focusable="false">
      <g transform={side === '右' ? 'translate(120 0) scale(-1 1)' : undefined} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path className="art-fill" d="M40 134 L38 96 C31 88 23 76 25 65 C27 56 35 57 39 65 L43 73 L43 36 C43 27 53 27 53 36 L53 63 L55 25 C55 15 66 15 66 25 L66 61 L68 30 C68 20 79 20 79 30 L79 63 L81 42 C81 33 91 33 91 42 L91 88 C91 108 86 122 84 134 Z" />
        <path d="M43 48 L53 48 M55 40 L66 40 M68 44 L79 44 M81 54 L91 54" strokeWidth="1.2" opacity=".65" />
        <path d="M47 74 C58 84 60 102 52 124" strokeWidth="1.6" />
        <path d="M45 88 C60 83 75 85 88 92" strokeWidth="1.6" />
        <path d="M50 70 C63 64 78 66 89 73" strokeWidth="1.6" />
        <path d="M62 92 L62 112 M74 90 L76 106" strokeWidth="1.2" opacity=".7" />
        <path d="M42 127 L82 127" strokeWidth="1.2" opacity=".65" />
      </g>
    </svg>
  );
}

function FaceMark() {
  return (
    <svg className="palm-art" viewBox="0 0 120 140" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path className="art-fill" d="M60 10 C85 10 97 33 95 61 C93 92 79 119 60 130 C41 119 27 92 25 61 C23 33 35 10 60 10 Z" />
        <path d="M31 46 C36 26 46 18 60 18 C74 18 84 26 89 46" strokeWidth="1.4" opacity=".8" />
        <path d="M25 66 C20 64 18 72 23 78 M95 66 C100 64 102 72 97 78" strokeWidth="1.4" />
        <path d="M38 58 C43 54 50 54 54 58 M66 58 C70 54 77 54 82 58" strokeWidth="1.8" />
        <path d="M39 68 C43 64 50 64 53 68 C50 71 43 71 39 68 Z M67 68 C70 64 77 64 81 68 C77 71 70 71 67 68 Z" strokeWidth="1.5" />
        <circle cx="46" cy="67.5" r="1.8" fill="currentColor" stroke="none" />
        <circle cx="74" cy="67.5" r="1.8" fill="currentColor" stroke="none" />
        <path d="M60 70 L57 88 C58 92 62 92 64 89" strokeWidth="1.5" />
        <path d="M49 104 C54 100 58 102 60 104 C62 102 66 100 71 104 C66 110 54 110 49 104 Z" strokeWidth="1.5" />
        <path d="M34 44 L86 44 M36 82 L84 82" strokeWidth="1" strokeDasharray="3 5" opacity=".45" />
      </g>
    </svg>
  );
}
