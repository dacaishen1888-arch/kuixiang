import { useEffect, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { accountRequest } from '../lib/account-client.ts';
import { useAccount } from '../account.tsx';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import type { RouteId } from '../components/nav-data.ts';
import './lantern.css';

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
  { light: '#c77aa3', color: '#8f4a76', dark: '#56294a' },
  { light: '#f0c080', color: '#e09a45', dark: '#6a3810' },
  { light: '#d4b48a', color: '#a07848', dark: '#3a2814' },
  { light: '#e09878', color: '#b85a3c', dark: '#4a2416' },
] as const;

type Draft = { id: string; text: string; status: string; pending?: boolean; dueCredits?: number };
type BoardRow = { id: string; rank: number; name: string; title: string; offeringTitle: string; body: string; spend: number; likes: number };
type SavedOrder = { id: string; productId?: string; status: string; meta?: string; cashCents?: number; amountCents?: number };

const ORDER_STATUS: Record<string, string> = { pending: '待支付', paid: '已支付', cancelled: '已取消', expired: '已过期' };

export function LanternPage({ go }: { go: (id: RouteId) => void }) {
  const { user, refresh } = useAccount();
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
  const lampCredits = chosen.amountCents;
  const canPayWithCredits = Boolean(user && user.balance >= lampCredits);

  async function loadBoard() {
    const result = await accountRequest<{ offerings?: BoardRow[] }>('/api/leaderboard');
    setBoard(result.ok && Array.isArray(result.data?.offerings) ? result.data.offerings : []);
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    let live = true;
    void accountRequest<{ offerings?: BoardRow[] }>('/api/leaderboard', { signal: controller.signal }).then((result) => {
      if (!live) return;
      setBoard(result.ok && Array.isArray(result.data?.offerings) ? result.data.offerings : []);
    }).finally(() => window.clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    void accountRequest<{ orders?: SavedOrder[] }>('/api/account').then((result) => {
      if (!result.ok) return;
      const lamps = (result.data.orders ?? []).filter((item) => item.productId?.startsWith('lamp-'));
      setSaved(lamps.map((item) => ({
        id: item.id,
        text: `${PRODUCTS.find((product) => product.id === item.productId)?.name ?? '祈福灯'} · ${item.meta || '祈福'}`,
        status: ORDER_STATUS[item.status] ?? item.status,
        pending: item.status === 'pending',
        dueCredits: item.cashCents ?? item.amountCents ?? 0,
      })));
    });
  }, []);

  async function submit() {
    const meta = `${anonymous ? '匿名' : donor || '未留名'}为${relation}${beneficiary || '亲人'}祈${theme} · ${wish}`.slice(0, 80);
    const result = await accountRequest<{ order: { id: string; status: string; cashCents?: number }; message?: string }>('/api/recharge/orders', {
      method: 'POST',
      body: JSON.stringify({ productId: lamp, meta, payWithCredits: canPayWithCredits }),
    });
    if (!result.ok) {
      setNote(result.message);
      return;
    }
    const paid = result.data.order.status === 'paid';
    setFresh((prev) => [{
      id: result.data.order.id,
      text: `${chosen?.name ?? ''} · ${meta}`,
      status: paid ? '已支付' : '待支付',
      pending: !paid,
      dueCredits: result.data.order.cashCents ?? lampCredits,
    }, ...prev]);
    setShowRecords(true);
    setNote(paid
      ? `已用 ${lampCredits} 象筹付清，灯已上万华神龛。`
      : user
        ? `象筹不够付清这盏灯（需 ${lampCredits} 象筹，现有 ${user.balance}）。灯单已记下待支付，付清之前不会上神龛。`
        : '灯单已记下，三十分钟内未支付会取消。付清之前，灯不会出现在神龛上。');
    setWish('');
    if (paid) {
      await loadBoard();
      await refresh();
    }
  }

  async function payPending(id: string) {
    const result = await accountRequest<{ message?: string }>(`/api/recharge/orders/${id}/pay-credits`, {
      method: 'POST',
      body: '{}',
    });
    if (!result.ok) {
      setNote(result.message);
      return;
    }
    const markPaid = (rows: Draft[]) => rows.map((row) => row.id === id ? { ...row, status: '已支付', pending: false } : row);
    setFresh(markPaid);
    setSaved(markPaid);
    setNote('已用象筹付清，灯已上万华神龛。');
    await loadBoard();
    await refresh();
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
    <div className="pg-lantern">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>祈福</b></div><div className="tt"><h1>祈福</h1><SealMark char="灯" /></div><div className="sub">一盏心灯 · 一份牵挂</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><button className="btn g sm" type="button" onClick={() => go('desk')}>← 返回揆象</button><span className="note">为家人点一盏心灯</span><button className="btn g sm" type="button" onClick={() => setShowRecords((value) => !value)}>祈福记录 {records.length}</button></div>
        {mine.map((item) => <i key={item.id} className="my-lamp" style={{ left: item.x, top: item.y }} />)}
        <div className="drift">{[
          rows.length ? rows.slice(0, 6).map((row) => `${row.name} 为家人点亮${row.offeringTitle || '心灯'}`) : ['愿家人平安', '愿身体安康', '愿心愿得偿', '愿家宅安宁', '愿所求皆成', '愿长寿康宁'],
          ['愿长寿康宁', '愿家宅安宁', '愿所求皆成', '愿心愿得偿', '愿家人平安', '愿身体安康'],
        ].map((line, rowIndex) => (
          <div key={rowIndex} className={`dl ${rowIndex === 0 ? 'dl-a' : 'dl-b'}`}>
            {[0, 1, 2, 3].map((copy) => (
              <div key={copy} className="dl-set" aria-hidden={copy > 0 || undefined}>
                {line.map((text, index) => <span key={`${rowIndex}-${copy}-${index}`}>{text}</span>)}
              </div>
            ))}
          </div>
        ))}</div>
        <div className="row">
          <form className="panel c1" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <div className="ptitle"><h2>为家人祈福</h2></div>
            <div className="frow"><div className="f"><label>给谁祈福</label><div className="in"><input value={beneficiary} maxLength={16} onChange={(event) => setBeneficiary(event.target.value)} /></div></div><div className="f"><label>祈福人姓名</label><div className="in"><input value={donor} maxLength={16} disabled={anonymous} onChange={(event) => setDonor(event.target.value)} /></div></div></div>
            <div className="f" style={{ marginTop: 16 }}><label>与您的关系</label><div className="pills">{RELATIONS.map((item) => <button key={item} type="button" className={`pill ${relation === item ? 'on' : ''}`} onClick={() => setRelation(item)}>{item}</button>)}</div></div>
            <div className="lamp-themes" style={{ marginTop: 24 }}>{THEMES.map(([name, line], index) => <button key={name} type="button" className={`lbtn ${theme === name ? 'on' : ''}`} onClick={() => setTheme(name)}><WishLantern name={name} face={LAMP_FACE[index]} index={index} /><div className="cap">{line}</div></button>)}</div>
            <div className="f" style={{ marginTop: 20 }}><label>愿望</label><div className="in ta"><textarea rows={2} value={wish} maxLength={40} placeholder="写下这一愿" onChange={(event) => setWish(event.target.value)} /></div></div>
            <div style={{ marginTop: 16 }}><label className="ck"><input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} /><span>不落姓名</span></label></div>
            <div className="g4" style={{ marginTop: 20, gap: 12 }}>{LAMPS.map((item) => <button key={item.id} type="button" className={`card-s ${lamp === item.id ? 'onf' : ''}`} style={{ textAlign: 'center', padding: 14 }} aria-pressed={lamp === item.id} onClick={() => setLamp(item.id)}><div className="hd" style={{ letterSpacing: 3 }}>{item.name.replace('祈福灯', '')}</div><div style={{ fontSize: 22, fontWeight: 600, color: '#f1dfb2', marginTop: 4 }}>{formatYuan(item.amountCents)}</div></button>)}</div>
            <div style={{ marginTop: 24 }}><button className="btn p wide" type="submit" onClick={(event) => { if (wish.trim().length < 2 || beneficiary.trim().length < 1) { event.preventDefault(); setNote('先写给谁祈福，再写下这一愿。'); return; } const id = Date.now(); setMine((prev) => [...prev, { id, x: event.clientX, y: event.clientY }]); window.setTimeout(() => setMine((prev) => prev.filter((row) => row.id !== id)), 4200); }}>{canPayWithCredits ? `用 ${lampCredits} 象筹点亮并上神龛` : `记下这一盏 · ${formatYuan(chosen.amountCents)}`}</button></div>
            <p className="note">{user ? `现有 ${user.balance} 象筹。100 象筹抵 1 元，象筹够时直接付清上神龛；不够只记待支付灯单，不上榜。` : '登录后象筹够可直接付清上神龛；未付清的灯不上榜。'}</p>
            {note && <p className="note">{note}</p>}
            {showRecords && <section id="lamp-records"><div className="ptitle"><h3>祈福记录</h3></div>{records.length === 0 ? <p className="note">登录后列出账户里的祈福订单。未登录时只保留本次写下的灯单。</p> : <div className="g2">{records.map((item) => <article className="card-s" key={item.id}><b>{item.text}</b><em>{item.status}</em>{item.pending && <button className="btn g sm" type="button" onClick={() => void payPending(item.id)}>用 {item.dueCredits ?? 0} 象筹付清上神龛</button>}</article>)}</div>}</section>}
          </form>
          <aside className="panel" style={{ width: 340, flex: 'none', display: 'flex', flexDirection: 'column' }}><div className="ptitle"><h2>万华神龛</h2></div><p className="note">按供案花费排列。名字按各自的展示设置。未支付的灯不上榜。</p>{board == null ? <div className="empty"><Censer /><p>正在读取……</p></div> : rows.length === 0 ? <div className="empty"><Censer /><p className="serif">虚位以待</p><p>还没有付清并写上案的祈愿。</p></div> : <ol className="g shrine-list">{rows.slice(0, 10).map((row) => <li key={row.id} className={`top medal-${row.rank} rank-${row.rank}`}><b className="shrine-rank">{row.rank}</b><span className="shrine-who"><strong>{row.name}</strong><small>{row.offeringTitle}</small></span><span className="shrine-meta"><em>{row.title}</em><span className="shrine-spend">{row.spend.toLocaleString()}<small>象筹</small></span></span><button className="shrine-like" type="button" aria-label={`为${row.name}点赞`} onClick={() => void like(row.id)}>赞 {row.likes}</button></li>)}</ol>}</aside>
        </div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function WishLantern({ name, face, index }: { name: string; face: { light: string; color: string; dark: string }; index: number }) {
  const id = `wish-${name}`;
  return (
    <span
      className="lantern-sway"
      style={{
        ['--sway-dur' as string]: `${(5.5 + index * (2 / 6)).toFixed(2)}s`,
        ['--sway-delay' as string]: `${(-0.65 - index * 0.93).toFixed(2)}s`,
        ['--flame-delay' as string]: `${(-0.2 - index * 0.47).toFixed(2)}s`,
      }}
    >
    <span className="lantern-hover">
    <span className="lantern-stack" style={{ ['--lamp' as string]: face.color }}>
      <span className="lantern-glow" aria-hidden="true" />
      <span className="lamp-glass" />
      <svg className="wish-lantern" viewBox="0 0 100 228" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-cap`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6d8" />
            <stop offset="0.5" stopColor="#e7c98a" />
            <stop offset="1" stopColor="#7a4e22" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="5" r="3.2" fill="none" stroke="#f6e7c4" strokeWidth="1.3" />
        <path d="M50 8.2v9" stroke="#f6e7c4" strokeWidth="1.4" />
        <path d="M16 18h68l-7 13H23z" fill={`url(#${id}-cap)`} stroke="#fff6d8" strokeWidth="0.7" />
        <rect x="24" y="30" width="52" height="4" rx="1" fill="#6a4018" />
        <path className="lamp-silk" d="M50 36l32 20 12 54-12 48-32 20-32-20-12-48 12-54z" fill="none" stroke="#f3e2b0" strokeWidth="1.1" />
        <path d="M30 54v104M70 54v104M50 40v46M50 132v44" fill="none" stroke="#fff6d8" strokeWidth="1.05" opacity="0.95" />
        <text className="lamp-word" x="50" y="92" textAnchor="middle" fill="#fffaf0" fontSize="15" fontFamily="KX Serif, serif">
          <tspan x="50" dy="0">{name[0]}</tspan>
          <tspan x="50" dy="18">{name[1]}</tspan>
        </text>
        <g className="flame">
          <ellipse cx="50" cy="162" rx="6" ry="9" fill="#ff9a32" />
          <ellipse cx="50" cy="164" rx="2.4" ry="5" fill="#fff6d0" />
        </g>
        <path d="M22 180h56l8 10H14z" fill={`url(#${id}-cap)`} stroke="#fff6d8" strokeWidth="0.7" />
        <path d="M34 190v30M50 190v34M66 190v30" fill="none" stroke="#f0d48a" strokeWidth="1.45" />
        <circle cx="34" cy="192" r="1.6" fill="#fff6d8" />
        <circle cx="50" cy="192" r="1.6" fill="#fff6d8" />
        <circle cx="66" cy="192" r="1.6" fill="#fff6d8" />
        <circle cx="34" cy="221" r="2" fill="#e7c98a" />
        <circle cx="50" cy="225" r="2" fill="#e7c98a" />
        <circle cx="66" cy="221" r="2" fill="#e7c98a" />
      </svg>
    </span>
    </span>
    </span>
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
