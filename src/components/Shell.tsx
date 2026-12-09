import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Backdrop } from './Backdrop.tsx';
import { LogoLockup } from './Logo.tsx';
import { Mark } from './Icon.tsx';
import { PageBanner } from './PageBanner.tsx';
import { useAccount } from '../account.tsx';
import { AccountPage } from '../pages/MemberPages.tsx';
import { accountRequest } from '../lib/account-client.ts';
import { copyText } from '../lib/clipboard.ts';
import { CREDITS_PER_YUAN, INVITE_INVITEE, INVITE_INVITER } from '../lib/account-model.ts';
import { checkedToday, rememberCheckin, todayKey } from '../lib/checkin.ts';
import { dayPage } from '../lib/almanac.ts';
import { playTone } from '../lib/sound.ts';
import { ICP_NUMBER } from '../lib/site.ts';
import { GROUPS, PAGE_TITLE, SHUSHU_IDS, activeGroup, isGroupRoute, type PageId, type RouteId } from './nav-data.ts';

export type { PageId } from './nav-data.ts';

const LEFT_TILES: Array<{ id: PageId; label: string; testing?: boolean }> = [
  { id: 'lantern', label: '祈福' },
  { id: 'lots', label: '灵签' },
  { id: 'bazi', label: '八字' },
  { id: 'dreams', label: '解梦' },
  { id: 'palm', label: '相术', testing: true },
  { id: 'naming', label: '起名' },
];

const RIGHT_TILES: Array<{ id: PageId; label: string; testing?: boolean }> = [
  { id: 'kline', label: '生辰' },
  { id: 'match', label: '姻缘' },
  { id: 'shushu', label: '术数' },
  { id: 'tarot', label: '塔罗' },
  { id: 'astro', label: '星座' },
  { id: 'fengshui', label: '风水' },
];

const SHUSHU_ON = new Set<string>(['shushu', ...SHUSHU_IDS]);

function sealOf(page: string): string {
  const map: Record<string, string> = {
    bazi: '命', ziwei: '星', astro: '星', match: '缘', kline: '生',
    liuyao: '卦', meihua: '梅', qimen: '门', liuren: '壬', xiaoliuren: '课',
    lots: '签', tarot: '牌', lenormand: '牌', dreams: '梦', almanac: '历', zheri: '日',
    fengshui: '宅', naming: '名', lantern: '灯', palm: '相', quiet: '斋', shushu: '术',
    records: '档', account: '户', invite: '引', recharge: '筹', offering: '案',
    'group-mingli': '命', 'group-zhanbu': '卜', 'group-qianpai': '签', 'group-tangwu': '堂',
  };
  return map[page] ?? '象';
}

const PAGE_LEAD: Partial<Record<RouteId, string>> = {
  palm: '手相或面相，照片只用于这一次。',
  astro: '行星黄经来自天文库，宫位随时刻与地点而定。',
  fengshui: '先定坐山，再看八宅与流年飞星。',
  shushu: '六门术数，从一张卡片进去。',
  records: '出生时间只留在这台浏览器里。',
  account: '登录之后才能看象筹和订单。',
  invite: '把引介码给朋友，双方各记一笔。',
  recharge: '象筹按档购买，付清才入账。',
  offering: '献案按花费排列，不寄物品。',
  about: '揆象在浏览器里排盘，数据不上传。',
  contact: '反馈走邮件，站点不保存表单。',
  faq: '历法、隐私和口径，都写在这里。',
  guide: '先填时间，再选城市和命例。',
  sitemap: '全部页面都列在这一页。',
  terms: '使用前先看这份约定。',
  privacy: '出生时间不离开这台浏览器。',
  method: '算法口径写在这一页。',
  'group-mingli': '四柱、星盘和流年，都从这里进。',
  'group-zhanbu': '起一卦，看这件事此刻宜进还是宜等。',
  'group-qianpai': '签、牌和梦，都留在页内看。',
  'group-tangwu': '黄历、方位、名字和一盏灯。',
};

function pageLead(page: RouteId): string {
  if (PAGE_LEAD[page]) return PAGE_LEAD[page];
  const item = GROUPS.flatMap((group) => group.items).find((entry) => entry.id === page);
  return item?.answers ?? '本地推算，数据不上传。';
}

function maskEmail(email: string | null): string {
  if (!email || !email.includes('@')) return '账号';
  const [name, host] = email.split('@');
  return `${name.slice(0, 1)}***@${host}`;
}

const THEME: Partial<Record<RouteId, string>> = {
  lantern: 'lantern', lots: 'lots', bazi: 'bazi', ziwei: 'bazi', dreams: 'dreams', palm: 'palm',
  naming: 'naming', kline: 'kline', match: 'match', shushu: 'shushu', qimen: 'shushu', meihua: 'shushu',
  liuren: 'shushu', xiaoliuren: 'shushu', lenormand: 'shushu', liuyao: 'liuyao', tarot: 'tarot',
  astro: 'astro', fengshui: 'fengshui', quiet: 'quiet',
};

function themeOf(page: RouteId): string {
  if (page.startsWith('group-zhanbu')) return 'shushu';
  if (page.startsWith('group-mingli')) return 'bazi';
  if (page.startsWith('group-qianpai')) return 'lots';
  if (page.startsWith('group-tangwu')) return 'fengshui';
  return THEME[page] ?? 'desk';
}

function todayLine() {
  const now = new Date();
  const page = dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const lunar = page.lunarText.replace(/^.*?年/, '');
  const solar = `${String(page.month).padStart(2, '0')}月${String(page.day).padStart(2, '0')}日`;
  const yi = page.yi.length ? `宜 ${page.yi.join('、')}` : '宜忌见黄历';
  return {
    solar: `${page.month}月${page.day}日`,
    date: `${page.month}月${page.day}日 · 农历${lunar}`,
    yi,
    detail: `${lunar} · ${solar} 周${page.week} · ${yi}`,
  };
}

function yuanOf(credits: number): string {
  const value = credits / CREDITS_PER_YUAN;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function InviteDock({ open, setOpen, loggedIn, openLogin }: { open: boolean; setOpen: (value: boolean) => void; loggedIn: boolean; openLogin: () => void }) {
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | ''>('');
  useEffect(() => {
    if (!open || !loggedIn) return;
    let alive = true;
    void accountRequest<{ invites: Array<{ code: string }> }>('/api/invites').then(async (result) => {
      if (!alive) return;
      if (result.ok && result.data.invites[0]) {
        setCode(result.data.invites[0].code);
        return;
      }
      const created = await accountRequest<{ code: string }>('/api/invites', { method: 'POST', body: '{}' });
      if (!alive) return;
      if (created.ok) setCode(created.data.code);
      else setNote(created.ok ? '' : created.message);
    });
    return () => { alive = false; };
  }, [open, loggedIn]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);
  const link = code ? `${window.location.origin}/?invite_code=${code}` : '';
  async function copy(kind: 'code' | 'link') {
    await copyText(kind === 'code' ? code : link);
    setCopied(kind);
    window.setTimeout(() => setCopied(''), 1400);
  }
  return (
    <div className="invite-dock">
      {open && <button className="invite-shade" type="button" aria-label="关闭邀请" onClick={() => setOpen(false)} />}
      {open && (
        <section className="invite-pop" role="dialog" aria-label="邀请好友">
          <h2 className="serif">邀请好友</h2>
          <p>每邀请 1 位新用户注册，你获得 {INVITE_INVITER} 象筹（可抵 {yuanOf(INVITE_INVITER)} 元）。对方另得 {INVITE_INVITEE} 象筹。把邀请码发给好友，或对方打开链接注册，都会绑到这枚码上并记入奖励。</p>
          {loggedIn ? (
            <>
              <p className="invite-code serif">{code || '…'}</p>
              <p className="invite-link">{link || '正在取邀请码'}</p>
              {note && <p className="note">{note}</p>}
              <div className="invite-actions">
                <button className="btn line" type="button" disabled={!code} onClick={() => void copy('code')}>{copied === 'code' ? '已复制' : '复制邀请码'}</button>
                <button className="btn gold" type="button" disabled={!code} onClick={() => void copy('link')}>{copied === 'link' ? '已复制' : '复制邀请链接'}</button>
              </div>
            </>
          ) : (
            <button className="btn gold" type="button" onClick={openLogin}>请先登录，再取邀请码</button>
          )}
        </section>
      )}
      <button className={`invite-fab ${open ? 'on' : ''}`} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>邀</button>
    </div>
  );
}

export function Shell({ page, go, children }: { page: RouteId; go: (id: RouteId) => void; children: ReactNode }) {
  const { user, refresh } = useAccount();
  useEffect(() => {
    const bar = document.querySelector('.glassbar');
    if (!bar) return;
    const apply = () => {
      const plaque = document.querySelector('.brand.plaque');
      const bottom = Math.max(bar.getBoundingClientRect().bottom, plaque?.getBoundingClientRect().bottom ?? 0);
      document.documentElement.style.setProperty('--bar-h', `${Math.ceil(bottom)}px`);
    };
    apply();
    const watcher = new ResizeObserver(apply);
    watcher.observe(bar);
    window.addEventListener('resize', apply);
    return () => {
      watcher.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [page]);
  const [sound, setSound] = useState(() => localStorage.getItem('kuixiang-sound') === 'on');
  const [signed, setSigned] = useState(() => checkedToday());
  const [toast, setToast] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [destinyPhase, setDestinyPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const destinyTimer = useRef(0);
  const [sideCount, setSideCount] = useState(LEFT_TILES.length);
  const [inviteOpen, setInviteOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); setMoreOpen(false); setDestinyPhase('closed'); }, [page]);
  useEffect(() => () => window.clearTimeout(destinyTimer.current), []);
  useEffect(() => {
    const reset = () => setSideCount(LEFT_TILES.length);
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, []);
  useLayoutEffect(() => {
    if (window.innerWidth < 1024) return;
    if (window.innerWidth >= 1440) {
      if (sideCount !== LEFT_TILES.length) setSideCount(LEFT_TILES.length);
      return;
    }
    const plaque = document.querySelector('.brand.plaque')?.getBoundingClientRect();
    const controls = document.querySelector('.glass-right')?.getBoundingClientRect();
    if (!plaque) return;
    const hits = (node: Element, box: DOMRect, pad = 8) => {
      const item = node.getBoundingClientRect();
      if (item.width < 2) return false;
      return item.right > box.left - pad && item.left < box.right + pad && item.bottom > box.top + 4 && item.top < box.bottom - 4;
    };
    const left = [...document.querySelectorAll('.bar-left .tile-row .nav-tile')];
    const right = [...document.querySelectorAll('.bar-right .tile-row .nav-tile')];
    const bar = document.querySelector('.bar-wrap');
    const barOverflow = Boolean(bar && bar.scrollWidth > bar.clientWidth + 2);
    const crowded = left.some((node) => hits(node, plaque))
      || right.some((node) => hits(node, plaque) || (controls ? hits(node, controls, 4) : false))
      || barOverflow;
    if (crowded && sideCount > 0) setSideCount((count) => Math.max(0, count - 1));
  }, [sideCount, page]);
  function openDestiny() {
    window.clearTimeout(destinyTimer.current);
    setDestinyPhase('open');
  }
  function closeDestiny() {
    window.clearTimeout(destinyTimer.current);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    destinyTimer.current = window.setTimeout(() => {
      if (reduce) {
        setDestinyPhase('closed');
        return;
      }
      setDestinyPhase('closing');
      destinyTimer.current = window.setTimeout(() => setDestinyPhase('closed'), 420);
    }, 150);
  }
  useEffect(() => {
    if (!moreOpen) return;
    const onPointer = (event: PointerEvent) => {
      const wrap = document.querySelector('.nav-more-wrap');
      if (wrap && event.target instanceof Node && wrap.contains(event.target)) return;
      setMoreOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [moreOpen]);
  useEffect(() => {
    const open = () => setAuthOpen(true);
    window.addEventListener('kuixiang-open-login', open);
    return () => window.removeEventListener('kuixiang-open-login', open);
  }, []);
  useEffect(() => {
    if (!authOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setAuthOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [authOpen]);

  async function signDay() {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const result = await accountRequest<{ day?: string }>('/api/checkin', { method: 'POST', body: '{}' });
    if (result.ok) {
      rememberCheckin(result.data.day ?? todayKey());
      setSigned(true);
      setToast('签到成功，赠送 100 灵力值');
      await refresh();
      return;
    }
    if (result.status === 409) {
      rememberCheckin(todayKey());
      setSigned(true);
      setToast('今日已签');
      return;
    }
    setToast(result.message);
  }
  const current = activeGroup(page);
  const featureTitle = page === 'unknown' ? '未找到这一页' : page === 'desk' || isGroupRoute(page) ? '' : PAGE_TITLE[page];

  const leftShown = LEFT_TILES.slice(0, sideCount);
  const rightShown = RIGHT_TILES.slice(0, sideCount);
  const overflowTiles = [...LEFT_TILES.slice(sideCount), ...RIGHT_TILES.slice(sideCount)];

  function tileOn(id: PageId) {
    if (id === 'shushu') return SHUSHU_ON.has(page);
    return page === id;
  }

  return (
    <div className="shell" data-theme={themeOf(page)} data-bg={page}>
      <a className="skip" href="#main">跳到正文</a>
      {page === 'desk' && <Backdrop prominent />}
      <header className="glassbar">
        <div className="phone-bar">
          <button className="menu-toggle" type="button" aria-expanded={menuOpen} aria-label={menuOpen ? '关闭导航' : '打开导航'} onClick={() => setMenuOpen((value) => !value)}>
            <i className="burger" />
          </button>
          <button className="phone-brand" type="button" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={22} />
          </button>
          <button className="head-btn account-chip phone-login" type="button" onClick={() => { if (!user) setAuthOpen(true); else go('account'); }}>
            {user?.email ? maskEmail(user.email) : user ? '账号' : '登录'}
          </button>
        </div>
        <div className="bar-wrap">
        <div className="bar-left">
          <div className="edge-frame">
            <button className={`today-mini ${page === 'almanac' ? 'on' : ''}`} aria-current={page === 'almanac' ? 'page' : undefined} onClick={() => go('almanac')}>
              <svg className="nav-glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="1.5" /><path d="M8 3.5v3M16 3.5v3M4 9.5h16" /></svg>
              <span className="today-copy">
                <b>今日黄历</b>
                <small className="today-detail">{todayLine().detail}</small>
              </span>
            </button>
            <i className="edge-rule" aria-hidden="true" />
            <button className={`lot-edge sign-edge ${signed ? 'done' : ''}`} type="button" onClick={() => void signDay()}>{signed ? '已签' : '签'}</button>
          </div>
          <nav className="tile-row" aria-label="左侧">
            {leftShown.map((item) => (
              <button key={item.id} type="button" className={`nav-tile ${tileOn(item.id) ? 'on' : ''}`} aria-current={tileOn(item.id) ? 'page' : undefined} onClick={() => go(item.id)}>
                {item.label}
                {item.testing && <i className="test-badge">测试中</i>}
              </button>
            ))}
          </nav>
          {overflowTiles.length > 0 && (
          <div className="nav-more-wrap">
            <button className="nav-more" type="button" aria-expanded={moreOpen} aria-haspopup="true" onClick={() => setMoreOpen((value) => !value)}><i className="nav-more-mark" aria-hidden="true" />更多</button>
            {moreOpen && (
              <div className="nav-more-pop" role="menu">
                {overflowTiles.map((item) => (
                  <button key={item.id} type="button" role="menuitem" className={tileOn(item.id) ? 'on' : ''} onClick={() => go(item.id)}>{item.label}</button>
                ))}
              </div>
            )}
          </div>
          )}
        </div>
        <div
          className={`brand-egg${destinyPhase === 'open' ? ' is-open' : ''}${destinyPhase === 'closing' ? ' is-closing' : ''}`}
          onMouseEnter={openDestiny}
          onMouseLeave={closeDestiny}
          onFocus={openDestiny}
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) closeDestiny(); }}
        >
        <button className="brand plaque" type="button" onClick={() => go('desk')} aria-label="揆象，回到首页">
          <LogoLockup mark={28} />
          <span className="seal" aria-hidden="true">揆</span>
        </button>
        {destinyPhase !== 'closed' && (
          <div className="destiny-drop" role="group" aria-label="揆象">
            <span className="destiny-stem" aria-hidden="true" />
            <span className="destiny-bar" aria-hidden="true" />
            <span className="destiny-side left" aria-hidden="true" />
            <span className="destiny-side right" aria-hidden="true" />
            <button className="destiny-card" type="button" onClick={() => go('destiny')}>
              <b className="serif">窥探命运</b>
              <small>DESTINY</small>
            </button>
            <button className="destiny-xiang" type="button" onClick={() => go('xiangwei')}>观象入微</button>
          </div>
        )}
        </div>
        <div className="bar-right">
          <nav className="tile-row" aria-label="右侧">
            {rightShown.map((item) => (
              <button key={item.id} type="button" className={`nav-tile ${tileOn(item.id) ? 'on' : ''}`} aria-current={tileOn(item.id) ? 'page' : undefined} onClick={() => go(item.id)}>
                {item.label}
                {item.testing && <i className="test-badge">测试中</i>}
              </button>
            ))}
          </nav>
          <div className="glass-right">
            <button className={`head-btn icon-sq quiet-btn ${page === 'quiet' ? 'on' : ''}`} type="button" aria-label="心斋" onClick={() => go('quiet')}>
              <Mark id="quiet" size={22} />
              <span className="quiet-label">心斋</span>
            </button>
            <button className={`head-btn icon-sq icon-btn ${page === 'records' ? 'on' : ''}`} type="button" title="档案" aria-label="档案" onClick={() => go('records')}>
              <Mark id="records" size={22} />
              <span className="tip">档案</span>
            </button>
            <button className={`head-btn account-chip ${page === 'account' ? 'on' : ''}`} type="button" onClick={() => { if (!user) setAuthOpen(true); else go('account'); }}>
              {user?.email ? maskEmail(user.email) : user ? '账号' : '登录'}
            </button>
          </div>
          <button className="menu-toggle" type="button" aria-expanded={menuOpen} aria-label={menuOpen ? '关闭导航' : '打开导航'} onClick={() => setMenuOpen((value) => !value)}>
            <i className="burger" />
          </button>
        </div>
        </div>
      </header>
      {menuOpen && (
        <div className="drawer-back" role="presentation" onClick={() => setMenuOpen(false)}>
          <nav className="site-drawer" aria-label="全站导航" onClick={(event) => event.stopPropagation()}>
            <header>
              <b className="serif">揆象</b>
              <button className="btn line" type="button" onClick={() => setMenuOpen(false)}>关闭</button>
            </header>
            <section>
              <h2>首页</h2>
              <button type="button" className={page === 'desk' ? 'on' : ''} onClick={() => go('desk')}><span>首页<small>回到案头</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
              <button type="button" className={page === 'quiet' ? 'on' : ''} onClick={() => go('quiet')}><span>心斋<small>计时呼吸</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
            </section>
            {GROUPS.map((group) => (
              <section key={group.id}>
                <h2>{group.label}</h2>
                {group.items.map((item) => (
                  <button key={item.id} type="button" className={page === item.id ? 'on' : ''} onClick={() => go(item.id)}>
                    <span>{item.label}{item.id === 'palm' && <i className="test-badge">测试中</i>}<small>{item.blurb}</small></span>
                    <i className="row-arrow" aria-hidden="true">›</i>
                  </button>
                ))}
              </section>
            ))}
            <section>
              <h2>入口</h2>
              <button type="button" className={page === 'records' ? 'on' : ''} onClick={() => go('records')}><span>档案<small>我的命例</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
              <button type="button" onClick={() => { setMenuOpen(false); if (!user) setAuthOpen(true); else go('account'); }}><span>登录<small>账户与象筹</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
              <button type="button" className={page === 'destiny' ? 'on' : ''} onClick={() => go('destiny')}><span>窥探命运<small>DESTINY</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
              <button type="button" className={page === 'xiangwei' ? 'on' : ''} onClick={() => go('xiangwei')}><span>观象入微<small>LOOK CLOSER</small></span><i className="row-arrow" aria-hidden="true">›</i></button>
            </section>
          </nav>
        </div>
      )}
      <InviteDock open={inviteOpen} setOpen={setInviteOpen} loggedIn={Boolean(user)} openLogin={() => setAuthOpen(true)} />
      {toast && (
        <p className="checkin-toast" role="status">
          {toast}
          <button type="button" onClick={() => setToast('')}>知道了</button>
        </p>
      )}
      {authOpen && (
        <div className="modal-back" role="presentation" onClick={() => setAuthOpen(false)}>
          <div role="dialog" aria-label="登录或注册" onClick={(event) => event.stopPropagation()}>
            <AccountPage go={go} dialog onClose={() => setAuthOpen(false)} />
          </div>
        </div>
      )}
      <nav className="tabbar" aria-label="手机">
        <button className={page === 'desk' ? 'on' : ''} aria-current={page === 'desk' ? 'page' : undefined} onClick={() => go('desk')}>首页</button>
        <button className={page === 'records' ? 'on' : ''} onClick={() => go('records')}>我的</button>
      </nav>
      <main id="main" className={page === 'desk' ? 'content content-home' : 'content'}>
        <div key={page} className="page-enter">
        {page === 'desk' ? children : (
          <div className="frame">
            {page !== 'unknown' && page !== 'xiangwei' && page !== 'destiny' && page !== 'barrel' && (
              <PageBanner
                page={page}
                title={isGroupRoute(page) ? (current?.label ?? '') : featureTitle}
                seal={sealOf(page)}
                lead={pageLead(page)}
                groupLabel={isGroupRoute(page) ? undefined : current?.label}
                onHome={() => go('desk')}
                testing={page === 'palm'}
              />
            )}
            {children}
          </div>
        )}
        </div>
        <footer className="site-foot">
          <button type="button" className="foot-brand" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={28} />
          </button>
          <p className="foot-bless">愿看盘的人，心安即可。</p>
          <nav className="foot-links" aria-label="站点信息">
            {([
              ['palm', '相术'],
              ['offering', '献案'],
              ['records', '档案'],
              ['account', '账户'],
              ['about', '关于'],
              ['guide', '指南'],
              ['faq', '问答'],
              ['sitemap', '地图'],
              ['contact', '联系'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)}>{label}</button>
            ))}
          </nav>
          <nav className="foot-agreements" aria-label="协议">
            <button type="button" onClick={() => go('terms')}>用户协议</button>
            <button type="button" onClick={() => go('privacy')}>隐私说明</button>
            <button type="button" onClick={() => go('method')}>算法说明</button>
          </nav>
          <p>本地推算 · 数据不上传</p>
          <p>内容仅供文化参考，不制造焦虑，也不构成医疗、法律或投资建议。</p>
          <button
            className="btn line sound-toggle"
            type="button"
            aria-pressed={sound}
            onClick={() => {
              const next = !sound;
              setSound(next);
              localStorage.setItem('kuixiang-sound', next ? 'on' : 'off');
              if (next) playTone(523, 0.18);
            }}
          >
            {sound ? '仪式音效开' : '仪式音效关'}
          </button>
          <p>© {new Date().getFullYear()} 揆象{ICP_NUMBER ? ` · ${ICP_NUMBER}` : ''}</p>
        </footer>
      </main>
    </div>
  );
}
