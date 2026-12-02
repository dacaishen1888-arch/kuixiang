import { useEffect, useState } from 'react';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import type { RouteId } from '../components/nav-data.ts';

const LAMPS = PRODUCTS.filter((item) => ['lamp-month', 'lamp-hundred', 'lamp-year', 'lamp-life'].includes(item.id));
const RELATIONS = ['自己', '父母', '伴侣', '子女', '友人', '其他'];
const THEMES = [
  ['平安', '愿人平安'],
  ['长寿', '愿身安康'],
  ['智慧', '愿心清明'],
  ['姻缘', '愿缘相守'],
  ['财福', '愿用度有余'],
  ['家宅', '愿宅院安宁'],
  ['事业', '愿所做有成'],
] as const;
const LAMP_COLORS = ['#c0392b', '#d4b06a', '#7f9a90', '#e7c2b8', '#f0dca0', '#8a6a30', '#c46a4a'];

type Draft = { id: string; text: string; status: string };
type BoardRow = { id: string; rank: number; name: string; title: string; offeringTitle: string; body: string; spend: number; likes: number };
type SavedOrder = { id: string; productId?: string; status: string; meta?: string };

const ORDER_STATUS: Record<string, string> = { pending: '待支付', paid: '已支付', cancelled: '已取消', expired: '已过期' };

export function LanternPage({ go }: { go: (id: RouteId) => void }) {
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
    <div className="pray-page">
      {rows.length > 0 && (
        <div className="danmaku" aria-label="已写下的祈愿">
          {rows.slice(0, 8).map((row) => (
            <span key={row.id}>{row.name} 为家人点亮{row.offeringTitle || '心灯'}</span>
          ))}
        </div>
      )}
      <div className="pray-top">
        <button className="btn line" type="button" onClick={() => go('desk')}>返回灵境</button>
        <button className="btn line" type="button" onClick={() => setShowRecords((value) => !value)}>祈福记录 {records.length}</button>
      </div>
      <div className="lantern-board">
        <form className="panel stack pray-card" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div className="section-title">
            <h2 className="serif">为家人祈福</h2>
          </div>
          <p className="note">一盏心灯 · 一份牵挂。写下给谁、点多久。未支付的灯不会出现在神龛上。</p>
          <label className="field">给谁祈福
            <input value={beneficiary} maxLength={16} onChange={(event) => setBeneficiary(event.target.value)} />
          </label>
          <label className="field">与您的关系
            <select value={relation} onChange={(event) => setRelation(event.target.value)}>
              {RELATIONS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="lamp-themes">
            {THEMES.map(([name, line], index) => (
              <button key={name} type="button" className={theme === name ? 'on' : ''} onClick={() => setTheme(name)}>
                <MiniLantern color={LAMP_COLORS[index] ?? '#d4b06a'} />
                <b className="serif">{name}</b>
                <small>{line}</small>
              </button>
            ))}
          </div>
          <div className="duration-cards" role="radiogroup" aria-label="供奉时长">
            {LAMPS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={lamp === item.id} className={lamp === item.id ? 'on' : ''} onClick={() => setLamp(item.id)}>
                <b className="serif">{item.name.replace('祈福灯·', '')}</b>
                <strong>{formatYuan(item.amountCents)}</strong>
              </button>
            ))}
          </div>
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
          <button className="btn gold" type="submit" disabled={wish.trim().length < 2 || beneficiary.trim().length < 1}>记下这一盏 · {formatYuan(chosen.amountCents)}</button>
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
            <div className="empty-state">
              <Censer />
              <p className="serif">虚位以待</p>
              <p>还没有付清并写上案的祈愿。</p>
            </div>
          ) : (
            <ol className="shrine-list">
              {rows.slice(0, 8).map((row) => (
                <li key={row.id} className={row.rank <= 3 ? `top medal-${row.rank}` : ''}>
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

function MiniLantern({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 28 36" aria-hidden="true">
      <path d="M14 2v6" stroke="#d4b06a" />
      <path d="M6 8h16c1 10-1 16-8 22C7 24 5 18 6 8z" fill={color} fillOpacity="0.85" stroke="#f0dca0" />
      <path d="M14 30v4" stroke="#f0dca0" />
    </svg>
  );
}

function Censer() {
  return (
    <svg className="censer" viewBox="0 0 80 72" aria-hidden="true">
      <path d="M28 18c4-10 20-10 24 0" fill="none" stroke="#d4b06a" />
      <path d="M18 28h44l-6 22H24z" fill="#3a2418" stroke="#d4b06a" />
      <path d="M22 50h36" stroke="#8a6a30" />
      <rect x="34" y="50" width="12" height="10" fill="#8a6a30" />
      <path d="M16 64h48" stroke="#d4b06a" />
    </svg>
  );
}
