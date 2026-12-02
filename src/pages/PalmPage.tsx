import { useState, type FormEvent } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';

export function PalmPage() {
  const [mode, setMode] = useState<'palm' | 'face'>('palm');
  const [hand, setHand] = useState<'左' | '右' | ''>('');
  const [fileName, setFileName] = useState('');
  const [image, setImage] = useState('');
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState('');
  const [reading, setReading] = useState('');
  const product = PRODUCTS.find((item) => item.id === (mode === 'palm' ? 'palm-report' : 'face-report'));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!consent || !fileName) return;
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
    <form className="panel stack member" onSubmit={(event) => void submit(event)}>
      <p className="lede">看手纹或面容的传统说法，只作文化参考，不是医学诊断，也不判断健康或性格定论。</p>
      <p className="testing-seal">测试中 · 图像解读尚未接通，这里不会写出报告。</p>
      <div className="segmented" role="tablist" aria-label="手相或面相">
        <button type="button" className={mode === 'palm' ? 'on' : ''} onClick={() => setMode('palm')}>手相</button>
        <button type="button" className={mode === 'face' ? 'on' : ''} onClick={() => setMode('face')}>面相</button>
      </div>
      {mode === 'palm' && (
        <fieldset className="spend-picks">
          <legend>哪一只手</legend>
          {(['左', '右'] as const).map((item) => (
            <label key={item} className={hand === item ? 'on' : ''}>
              <input type="radio" name="hand" checked={hand === item} onChange={() => setHand(item)} />
              {item}手
            </label>
          ))}
        </fieldset>
      )}
      <label className="field">照片
        <input type="file" accept="image/*" capture="environment" onChange={(event) => {
          const file = event.target.files?.[0];
          setFileName(file?.name ?? '');
          setImage('');
          setReading('');
          if (!file) return;
          if (file.size > 900_000) {
            setNote('照片请小于 900KB，这次没有上传。');
            return;
          }
          const reader = new FileReader();
          reader.onload = () => setImage(typeof reader.result === 'string' ? reader.result : '');
          reader.readAsDataURL(file);
        }} />
      </label>
      <ul className="note">
        <li>光线均匀，手掌或面部占满画面，不要过度美颜。</li>
        <li>照片只为这一次报告准备。模型尚未接通时，服务器不保存图片，也不会写出报告。</li>
      </ul>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>我同意这张照片只用于这一次文化参考，不用于其他用途。</span>
      </label>
      <p className="note">报告价 {product ? formatYuan(product.amountCents) : ''}。模型未接通时不会写出报告，未支付的订单也不会被当成已付款。</p>
      <button className="btn" type="submit" disabled={!consent || !image}>提交并记下订单</button>
      {note && <p className="callout">{note}</p>}
      {reading && <article className="panel"><h2 className="serif">这次的说法</h2><p>{reading}</p></article>}
      <div className="empty-state">
        <span className="desk-mark" aria-hidden="true" />
        <p>这里不会展示示例报告。</p>
      </div>
    </form>
  );
}
