import { useState } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';

const LAMPS = PRODUCTS.filter((item) => item.id.startsWith('lamp-'));
const RELATIONS = ['自己', '父母', '伴侣', '子女', '友人', '其他'];
const THEMES = [
  ['平安', '愿人平安'],
  ['长寿', '愿身安康'],
  ['智慧', '愿心清明'],
  ['姻缘', '愿缘相守'],
  ['财运', '愿用度有余'],
  ['家宅', '愿宅院安宁'],
  ['事业', '愿所做有成'],
] as const;

type Draft = { id: string; text: string; status: string };

export function LanternPage() {
  const [beneficiary, setBeneficiary] = useState('');
  const [relation, setRelation] = useState(RELATIONS[0]);
  const [lamp, setLamp] = useState<(typeof LAMPS)[number]['id']>('lamp-night');
  const [donor, setDonor] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [wish, setWish] = useState('');
  const [theme, setTheme] = useState<(typeof THEMES)[number][0]>('平安');
  const [records, setRecords] = useState<Draft[]>([]);
  const [note, setNote] = useState('');
  const chosen = LAMPS.find((item) => item.id === lamp) ?? LAMPS[0];

  async function submit() {
    const meta = `${anonymous ? '匿名' : donor || '未留名'}为${relation}${beneficiary || '亲人'}祈${theme} · ${wish}`.slice(0, 80);
    const result = await accountRequest<{ order: { id: string; status: string } }>('/api/recharge/orders', {
      method: 'POST',
      body: JSON.stringify({ productId: lamp, meta }),
    });
    if (!result.ok) {
      setNote(result.message);
      return;
    }
    setRecords((prev) => [{ id: result.data.order.id, text: `${chosen?.name ?? ''} · ${meta}`, status: '待支付' }, ...prev]);
    setNote('灯单已记下，三十分钟内未支付会取消。付清之前，灯不会出现在最近的记录里。');
    setWish('');
  }

  return (
    <div className="offering-layout">
      <form className="panel stack" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <h2 className="serif">为家人祈福</h2>
        <p className="note">为某人点一盏灯。这不是法事，也不寄出物品。未支付的单会过期。</p>
        <label className="field">给谁祈福
          <input value={beneficiary} maxLength={16} onChange={(event) => setBeneficiary(event.target.value)} />
        </label>
        <div className="lamp-themes">
          {THEMES.map(([name, line]) => (
            <button key={name} type="button" className={theme === name ? 'on' : ''} onClick={() => setTheme(name)}>
              <b className="serif">{name}</b>
              <small>{line}</small>
            </button>
          ))}
        </div>
        <label className="field">与您的关系
          <select value={relation} onChange={(event) => setRelation(event.target.value)}>
            {RELATIONS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <fieldset className="spend-picks">
          <legend>灯与时长</legend>
          {LAMPS.map((item) => (
            <label key={item.id} className={lamp === item.id ? 'on' : ''}>
              <input type="radio" name="lamp" checked={lamp === item.id} onChange={() => setLamp(item.id)} />
              {item.name} {formatYuan(item.amountCents)}
            </label>
          ))}
        </fieldset>
        <label className="field">落款
          <input value={donor} maxLength={16} disabled={anonymous} onChange={(event) => setDonor(event.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
          <span>不落姓名</span>
        </label>
        <label className="field">一句祝愿
          <textarea rows={3} value={wish} maxLength={40} onChange={(event) => setWish(event.target.value)} />
        </label>
        <button className="btn" type="submit" disabled={wish.trim().length < 2 || beneficiary.trim().length < 1}>记下这一盏</button>
        {note && <p className="callout">{note}</p>}
      </form>
      <section className="panel stack">
        <h2 className="serif">我的灯单</h2>
        {records.length === 0 ? (
          <div className="empty-state">
            <span className="desk-mark" aria-hidden="true" />
            <p>还没有灯单。</p>
          </div>
        ) : (
          <ul className="order-list">
            {records.map((item) => (
              <li key={item.id}><b>{item.text}</b><em>{item.status}</em></li>
            ))}
          </ul>
        )}
        <h2 className="serif">最近点亮</h2>
        <p className="note">只显示已经付清的灯。眼下支付通道未接通，所以这里是空的，不会拿未支付的单来充数。</p>
        <div className="empty-state"><p>最近还没有点亮的灯。</p></div>
      </section>
    </div>
  );
}
