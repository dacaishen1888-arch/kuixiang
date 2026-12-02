import { useEffect, useState } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';

const LAMPS = PRODUCTS.filter((item) => ['lamp-month', 'lamp-hundred', 'lamp-year', 'lamp-life'].includes(item.id));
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
const AMBIENT = ['诚心祈愿', '愿灯火长明', '愿家人安稳', '月白风清'];

type Draft = { id: string; text: string; status: string };
type BoardRow = { id: string; rank: number; name: string; title: string; offeringTitle: string; body: string; spend: number; likes: number };
type SavedOrder = { id: string; productId?: string; status: string; meta?: string };

const ORDER_STATUS: Record<string, string> = { pending: '待支付', paid: '已支付', cancelled: '已取消', expired: '已过期' };

export function LanternPage() {
  const [beneficiary, setBeneficiary] = useState('');
  const [relation, setRelation] = useState(RELATIONS[0]);
  const [lamp, setLamp] = useState<(typeof LAMPS)[number]['id']>('lamp-month');
  const [donor, setDonor] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [wish, setWish] = useState('');
  const [theme, setTheme] = useState<(typeof THEMES)[number][0]>('平安');
  const [fresh, setFresh] = useState<Draft[]>([]);
  const [saved, setSaved] = useState<Draft[]>([]);
  const [showRecords, setShowRecords] = useState(false);
  const [note, setNote] = useState('');
  const [board, setBoard] = useState<BoardRow[] | null>(null);
  const chosen = LAMPS.find((item) => item.id === lamp) ?? LAMPS[0];

  useEffect(() => {
    void accountRequest<{ offerings: BoardRow[] }>('/api/leaderboard').then((result) => {
      setBoard(result.ok ? result.data.offerings : []);
    });
    void accountRequest<{ orders?: SavedOrder[] }>('/api/account').then((result) => {
      if (!result.ok) return;
      const lamps = (result.data.orders ?? []).filter((item) => item.productId?.startsWith('lamp-'));
      setSaved(lamps.map((item) => ({
        id: item.id,
        text: `${PRODUCTS.find((product) => product.id === item.productId)?.name ?? '祈福灯'} · ${item.meta || '祈福'}`,
        status: ORDER_STATUS[item.status] ?? item.status,
      })));
    });
  }, []);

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
    setFresh((prev) => [{ id: result.data.order.id, text: `${chosen?.name ?? ''} · ${meta}`, status: '待支付' }, ...prev]);
    setShowRecords(true);
    setNote('灯单已记下，三十分钟内未支付会取消。付清之前，灯不会出现在神龛上。');
    setWish('');
  }

  async function like(id: string) {
    const result = await accountRequest<{ likes: number }>(`/api/offerings/${id}/like`, { method: 'POST', body: '{}' });
    if (!result.ok) {
      setNote(result.message);
      return;
    }
    setBoard((prev) => prev?.map((row) => row.id === id ? { ...row, likes: result.data.likes } : row) ?? prev);
  }

  const rows = board ?? [];
  const records = [...fresh, ...saved.filter((item) => !fresh.some((row) => row.id === item.id))];

  return (
    <div className="lantern-page">
      <div className="danmaku" aria-label={rows.length ? '已写下的祈愿' : '氛围文字，不是访客留下的祈愿'}>
        {(rows.length ? rows.slice(0, 8).map((row) => row.body) : AMBIENT).map((line, index) => (
          <span key={`${line}-${index}`}>{line}</span>
        ))}
      </div>
      {!rows.length && <p className="note">弹幕里的「诚心祈愿」是页面气氛，不是某位访客写下的。</p>}
      <div className="offering-layout">
        <form className="panel stack" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="section-title">
            <h2 className="serif">为家人祈福</h2>
            <button className="btn line" type="button" onClick={() => setShowRecords((value) => !value)}>祈福记录 {records.length}</button>
          </div>
          <label className="field">给谁祈福
            <input value={beneficiary} maxLength={16} onChange={(event) => setBeneficiary(event.target.value)} />
          </label>
          <label className="field">与您的关系
            <select value={relation} onChange={(event) => setRelation(event.target.value)}>
              {RELATIONS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="lamp-themes">
            {THEMES.map(([name, line]) => (
              <button key={name} type="button" className={theme === name ? 'on' : ''} onClick={() => setTheme(name)}>
                <b className="serif">{name}</b>
                <small>{line}</small>
              </button>
            ))}
          </div>
          <fieldset className="spend-picks">
            <legend>供奉时长</legend>
            {LAMPS.map((item) => (
              <label key={item.id} className={lamp === item.id ? 'on' : ''}>
                <input type="radio" name="lamp" checked={lamp === item.id} onChange={() => setLamp(item.id)} />
                {item.name.replace('祈福灯·', '')} {formatYuan(item.amountCents)}
              </label>
            ))}
          </fieldset>
          <label className="field">祈福人姓名
            <input value={donor} maxLength={16} disabled={anonymous} onChange={(event) => setDonor(event.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
            <span>不落姓名</span>
          </label>
          <label className="field">愿望
            <textarea rows={3} value={wish} maxLength={40} onChange={(event) => setWish(event.target.value)} />
          </label>
          <button className="btn" type="submit" disabled={wish.trim().length < 2 || beneficiary.trim().length < 1}>记下这一盏</button>
          {note && <p className="callout">{note}</p>}
          {showRecords && (
            <section id="lamp-records">
              <h3 className="serif">祈福记录</h3>
              {records.length === 0 ? <p className="note">登录后这里列出账户里的祈福订单。未登录时只保留这次写下的灯单。</p> : (
                <ul className="order-list">{records.map((item) => <li key={item.id}><b>{item.text}</b><em>{item.status}</em></li>)}</ul>
              )}
            </section>
          )}
        </form>
        <aside className="panel stack shrine">
          <h2 className="serif">万华神龛</h2>
          <p className="note">按献案花费排列。名字按各自的展示设置。未支付的灯不上榜。</p>
          {board == null ? <p className="note">正在读取…</p> : rows.length === 0 ? (
            <div className="empty-state"><p className="serif">虚位以待</p><p>还没有付清并写上案的祈愿。</p></div>
          ) : (
            <ol className="shrine-list">
              {rows.slice(0, 8).map((row) => (
                <li key={row.id} className={row.rank <= 3 ? 'top' : ''}>
                  <b>{row.rank}</b>
                  <span>{row.name}<small>{row.offeringTitle}</small></span>
                  <em>{row.title}</em>
                  <span>{row.spend}</span>
                  <button type="button" onClick={() => void like(row.id)}>赞 {row.likes}</button>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
