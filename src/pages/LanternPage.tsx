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
const LAMP_FACE = [
  ['#c0392b', '平'],
  ['#d4b06a', '寿'],
  ['#6f9a86', '慧'],
  ['#a87898', '缘'],
  ['#e09a45', '福'],
  ['#a07848', '宅'],
  ['#c46a4a', '业'],
] as const;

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
  const [mine, setMine] = useState<Array<{ id: number; x: number; y: number }>>([]);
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
      <SkyField />
      {mine.map((item) => <i key={item.id} className="my-lamp" style={{ left: item.x, top: item.y }} />)}
      {rows.length > 0 && (
        <div className="danmaku" aria-label="已写下的祈愿">
          {rows.slice(0, 8).map((row) => (
            <span key={row.id}>{row.name} 为家人点亮{row.offeringTitle || '心灯'}</span>
          ))}
        </div>
      )}
      <div className="pray-top">
        <button className="btn line" type="button" onClick={() => go('desk')}>返回首页</button>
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
          <div className="lamp-themes card-grid">
            {THEMES.map(([name, line], index) => (
              <button key={name} type="button" className={theme === name ? 'on' : ''} onClick={() => setTheme(name)}>
                <WishLantern color={LAMP_FACE[index][0]} glyph={LAMP_FACE[index][1]} />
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
            <textarea rows={2} value={wish} maxLength={40} placeholder="写下这一愿" onChange={(event) => setWish(event.target.value)} />
          </label>
          <button className="btn gold" type="submit" disabled={wish.trim().length < 2 || beneficiary.trim().length < 1} onClick={(event) => {
            const id = Date.now();
            setMine((prev) => [...prev, { id, x: event.clientX, y: event.clientY }]);
            window.setTimeout(() => setMine((prev) => prev.filter((row) => row.id !== id)), 4200);
          }}>记下这一盏 · {formatYuan(chosen.amountCents)}</button>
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

function SkyField() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.matchMedia('(max-width: 800px)').matches;
  const count = reduce ? 6 : narrow ? 7 : 14;
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  return (
    <div className={`sky-field ${paused ? 'is-paused' : ''} ${reduce ? 'is-still' : ''}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <i
          key={index}
          className={`sky-lamp layer-${index % 3}`}
          style={{
            left: `${(index * 13 + 4) % 96}%`,
            animationDuration: `${22 + (index % 6) * 5}s, ${2 + (index % 4) * 0.4}s`,
            animationDelay: `${-index * 2.1}s, 0s`,
            ['--sway' as string]: `${(index % 2 ? 1 : -1) * (10 + (index % 5) * 4)}px`,
          }}
        />
      ))}
    </div>
  );
}

function WishLantern({ color, glyph }: { color: string; glyph: string }) {
  const id = `wish-${glyph}`;
  return (
    <svg className="wish-lantern" viewBox="0 0 120 168" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#2a140c" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="0.7" stopColor={color} stopOpacity="0.82" />
          <stop offset="1" stopColor="#1a0c10" />
        </linearGradient>
        <radialGradient id={`${id}-fire`} cx="50%" cy="60%">
          <stop offset="0" stopColor="#fff6d0" />
          <stop offset="0.45" stopColor="#e09a45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M60 2v12" stroke="#d4b06a" strokeWidth="1.6" />
      <path d="M16 16h88l-4 8H20z" fill="#e7c98a" />
      <path d="M18 24h84c4 16 8 72 0 100H18c-8-28-4-84 0-100z" fill={`url(#${id})`} />
      <path d="M36 24v100M60 24v100M84 24v100" stroke="rgba(240,220,160,.45)" />
      <ellipse className="flame" cx="60" cy="78" rx="16" ry="22" fill={`url(#${id}-fire)`} />
      <text x="60" y="86" textAnchor="middle" fill="#f6e7c4" fontSize="22" fontFamily="KX Serif, serif">{glyph}</text>
      <path d="M16 124h88l-4 8H20z" fill="#c4a36a" />
      <path d="M60 128v10" stroke="#d4b06a" />
      <path d="M52 140c4 10 12 10 16 0" fill="none" stroke="#c0392b" strokeWidth="1.4" />
      <path d="M60 138v14" stroke="#c0392b" />
    </svg>
  );
}

function Censer() {
  return (
    <svg className="censer" viewBox="0 0 160 150" aria-hidden="true">
      <defs>
        <linearGradient id="wood" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6a4a32" />
          <stop offset="1" stopColor="#2a1a14" />
        </linearGradient>
        <radialGradient id="flame" cx="50%" cy="60%">
          <stop offset="0" stopColor="#fff1c8" />
          <stop offset="0.5" stopColor="#e09a45" />
          <stop offset="1" stopColor="#a84832" />
        </radialGradient>
      </defs>
      <path d="M8 118c24-28 40-28 58-8 16 18 40 16 62-10 8 22 10 36 4 40H16z" fill="#1a1424" opacity="0.85" />
      <rect x="18" y="102" width="124" height="16" rx="3" fill="url(#wood)" />
      <ellipse cx="80" cy="118" rx="50" ry="6" fill="rgba(0,0,0,.35)" />
      <path d="M48 78h64l-8 28H56z" fill="#5a4030" stroke="#d4b06a" />
      <path d="M58 70h44l-4 8H62z" fill="#c4a36a" />
      <ellipse cx="80" cy="78" rx="22" ry="6" fill="#3a2418" />
      <path d="M80 46c8 10 8 18 0 26-8-8-8-16 0-26z" fill="url(#flame)" />
      <ellipse cx="80" cy="132" rx="18" ry="4" fill="#8a6844" />
    </svg>
  );
}
