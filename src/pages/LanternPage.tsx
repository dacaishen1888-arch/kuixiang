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
  { light: '#e07060', color: '#c0392b', dark: '#4a140e' },
  { light: '#f0d7a0', color: '#c4a15a', dark: '#5a4018' },
  { light: '#b7ddd4', color: '#5f9a90', dark: '#1a3834' },
  { light: '#c48aa0', color: '#8a3a55', dark: '#3a1824' },
  { light: '#f0c080', color: '#e09a45', dark: '#6a3810' },
  { light: '#d4b48a', color: '#a07848', dark: '#3a2814' },
  { light: '#e09878', color: '#b85a3c', dark: '#4a2416' },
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
      <form className="pray-shell" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div className="lantern-board">
        <div className="panel pray-card">
          <p className="pray-kicker">A LAMP, A NAME, A WISH <button type="button" onClick={() => go('desk')}>回首页</button></p>
          <p className="pray-kicker-cn">一盏心灯 · 一份牵挂</p>
          <h2 className="serif pray-title">为家人祈福</h2>
          <div className="pray-fields">
            <label className="field">给谁祈福
              <input value={beneficiary} maxLength={16} onChange={(event) => setBeneficiary(event.target.value)} />
            </label>
            <label className="field">与您的关系
              <select value={relation} onChange={(event) => setRelation(event.target.value)}>
                {RELATIONS.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <div className="field donor-col">
              <span>祈福人姓名</span>
              <input value={donor} maxLength={16} disabled={anonymous} onChange={(event) => setDonor(event.target.value)} />
              <label className="check">
                <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
                <span>不落姓名</span>
              </label>
            </div>
          </div>
          <div className="lamp-themes">
            {THEMES.map(([name, line], index) => (
              <button key={name} type="button" className={theme === name ? 'on' : ''} onClick={() => setTheme(name)}>
                <WishLantern name={name} face={LAMP_FACE[index]} />
                <small className="lamp-line">{line}</small>
              </button>
            ))}
          </div>
          <label className="field wish-field">愿望
            <textarea rows={2} value={wish} maxLength={40} placeholder="写下这一愿" onChange={(event) => setWish(event.target.value)} />
          </label>
          <div className="duration-cards" role="radiogroup" aria-label="供奉时长">
            {LAMPS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={lamp === item.id} className={lamp === item.id ? 'on' : ''} onClick={() => setLamp(item.id)}>
                <b className="serif">{item.name.replace('祈福灯·', '')}</b>
                <strong>{formatYuan(item.amountCents)}</strong>
              </button>
            ))}
          </div>
          <button className="btn gold pray-submit" type="submit" disabled={wish.trim().length < 2 || beneficiary.trim().length < 1} onClick={(event) => {
            const id = Date.now();
            setMine((prev) => [...prev, { id, x: event.clientX, y: event.clientY }]);
            window.setTimeout(() => setMine((prev) => prev.filter((row) => row.id !== id)), 4200);
          }}>记下这一盏 · {formatYuan(chosen.amountCents)}</button>
          <button className="btn line pray-side" type="button" onClick={() => setShowRecords((value) => !value)}>祈福记录 {records.length}</button>
          {note && <p className="callout">{note}</p>}
          {showRecords && (
            <section id="lamp-records">
              <h3 className="serif">祈福记录</h3>
              {records.length === 0 ? <p className="note">登录后这里列出账户里的祈福订单。未登录时只保留这次写下的灯单。</p> : (
                <ul className="order-list">{records.map((item) => <li key={item.id}><b>{item.text}</b><em>{item.status}</em></li>)}</ul>
              )}
            </section>
          )}
        </div>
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
      </form>
    </div>
  );
}

function SkyField() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.matchMedia('(max-width: 800px)').matches;
  const count = reduce ? 8 : narrow ? 12 : 28;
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

function WishLantern({ name, face }: { name: string; face: { light: string; color: string; dark: string } }) {
  const id = `wish-${name}`;
  return (
    <svg className="wish-lantern" viewBox="0 0 120 150" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" x2="1">
          <stop offset="0" stopColor={face.dark} />
          <stop offset="0.22" stopColor={face.color} />
          <stop offset="0.48" stopColor={face.light} />
          <stop offset="0.72" stopColor={face.color} />
          <stop offset="1" stopColor={face.dark} />
        </linearGradient>
        <linearGradient id={`${id}-cap`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f8ecc8" />
          <stop offset="0.45" stopColor="#c4a15a" />
          <stop offset="1" stopColor="#6a4a20" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="42%" cy="40%">
          <stop offset="0" stopColor="#fff6d0" stopOpacity="0.95" />
          <stop offset="0.42" stopColor={face.light} stopOpacity="0.45" />
          <stop offset="1" stopColor={face.color} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.7" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path d="M60 2v10" stroke="#e7c98a" strokeWidth="1.6" />
      <ellipse cx="60" cy="14" rx="28" ry="5" fill={`url(#${id}-cap)`} />
      <path d="M36 14h48l-4 7H40z" fill={`url(#${id}-cap)`} />
      <ellipse cx="60" cy="68" rx="40" ry="46" fill={`url(#${id}-body)`} />
      <path d="M42 28c-1 22 1 48 6 64M60 24v72M78 28c1 22-1 48-6 64" fill="none" stroke="rgba(255,236,190,.6)" strokeWidth="1.2" />
      <ellipse cx="52" cy="62" rx="18" ry="26" fill={`url(#${id}-glow)`} />
      <ellipse cx="60" cy="112" rx="32" ry="6" fill={`url(#${id}-cap)`} />
      <path d="M34 112h52l-3 6H37z" fill="#8a6230" />
      <path d="M60 118v8" stroke="#c0392b" strokeWidth="1.3" />
      <path d="M52 126c2.4 4 5 4 8 0M60 126c2.4 4 5 4 8 0" fill="none" stroke="#c0392b" strokeWidth="1.1" />
      <text className="lamp-word" x="60" y="52" textAnchor="middle" fill="#fff6e4" fontSize="28" fontFamily="KX Serif, Songti SC, serif" stroke="#e7a84a" strokeWidth="0.6" paintOrder="stroke fill" filter={`url(#${id}-soft)`}>
        <tspan x="60" dy="0">{name[0]}</tspan>
        <tspan x="60" dy="32">{name[1]}</tspan>
      </text>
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
