import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { dayPage } from '../lib/almanac.ts';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { LogoLockup } from './Logo.tsx';
import { ICP_NUMBER } from '../lib/site.ts';
import { GROUPS, PAGE_TITLE, activeGroup, isGroupRoute, type PageId, type RouteId } from './nav-data.ts';

const LEFT_NAV: Array<[PageId, string]> = [['lantern', '祈福'], ['lots', '灵签'], ['bazi', '八字'], ['dreams', '解梦'], ['naming', '起名']];
const RIGHT_NAV: Array<[PageId, string]> = [['kline', '生辰'], ['match', '姻缘'], ['liuyao', '占卜'], ['tarot', '塔罗'], ['almanac', '黄历']];
const DRAWER_LABEL: Partial<Record<PageId, string>> = { fengshui: '风水', lantern: '祈福', astro: '星盘' };
const TESTING = new Set<PageId>(['astro', 'fengshui']);

export type { PageId } from './nav-data.ts';

export function Shell({ page, go, children }: { page: RouteId; go: (id: RouteId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [cases, setCases] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [more, setMore] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
  const logoTimer = useRef<number>(0);
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);
  const current = activeGroup(page);
  const featureTitle = page === 'unknown' ? '未找到这一页' : page === 'desk' || isGroupRoute(page) ? '' : PAGE_TITLE[page];

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setCases(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setCases(false);
  }, [page]);

  useEffect(() => {
    if (!cases) return;
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node) || menuRef.current?.contains(target)) return;
      setCases(false);
    }
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [cases]);

  function downloadProfiles() {
    const blob = new Blob([JSON.stringify(profiles, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '揆象命主.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function onImport(file: File) {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<Profile>[] | { profiles?: Partial<Profile>[] };
    const list = Array.isArray(parsed) ? parsed : parsed.profiles;
    if (!Array.isArray(list)) throw new Error('文件里没有命主列表');
    importProfiles(list as Profile[]);
  }

  function showLogo() {
    if (window.matchMedia('(hover: none)').matches) return;
    window.clearTimeout(logoTimer.current);
    setLogoOpen(true);
  }
  function hideLogo() {
    window.clearTimeout(logoTimer.current);
    logoTimer.current = window.setTimeout(() => setLogoOpen(false), 150);
  }

  return (
    <div className="shell">
      <a className="skip" href="#main">跳到正文</a>
      <Backdrop prominent={page === 'desk'} />
      <header className="glassbar" ref={menuRef}>
        <button className="menu-toggle" type="button" aria-label="打开导航" onClick={() => setDrawer(true)}>☰</button>
        <button className="mobile-brand" type="button" onClick={() => go('desk')} aria-label="揆象，回到首页">
          <LogoLockup mark={22} />
        </button>
        <div className="bar-wrap">
        <div className="bar-left">
          <button className="almanac-chip" type="button" onClick={() => go('almanac')}>
            <b>今日黄历</b>
            <small>{today.lunarText.replace(/^.*年/, '')}</small>
            <small>{today.month}月{today.day}日 星期{today.week}</small>
          </button>
          <nav className="tile-row" aria-label="左侧">
            {LEFT_NAV.map(([id, label]) => (
              <button key={id} type="button" className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
            ))}
          </nav>
          <div className="nav-more-wrap">
            <button className="nav-more" type="button" aria-expanded={more} onClick={() => setMore((value) => !value)}>更多</button>
            {more && (
              <div className="nav-more-pop" role="menu">
                {[...LEFT_NAV, ...RIGHT_NAV, ['astro', '星座'], ['fengshui', '风水'], ['quiet', '心斋']] .map(([id, label]) => (
                  <button key={id} type="button" onClick={() => { setMore(false); go(id as PageId); }}>{label}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="brand-egg" onMouseEnter={showLogo} onMouseLeave={hideLogo}>
          <button className="brand plaque" type="button" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={28} />
          </button>
          {logoOpen && (
            <button className="logo-drop" type="button" onClick={() => go('destiny')}>
              <b className="serif">窥探命运</b>
              <small>DESTINY</small>
            </button>
          )}
        </div>
        <div className="bar-right">
          <nav className="tile-row" aria-label="右侧">
            {RIGHT_NAV.map(([id, label]) => (
              <button key={id} type="button" className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
            ))}
          </nav>
          <div className="glass-right">
            <button className="btn line" type="button" onClick={() => go('quiet')}>心斋</button>
            <div className="cases">
              <button className="btn line" aria-expanded={cases} onClick={() => setCases((value) => !value)}>
                档案{dirty ? ' · 未保存' : ''}
              </button>
              {cases && (
                <div className="case-menu" role="menu">
                  <button className="btn gold" onClick={() => { saveDraft(); setCases(false); }}>保存</button>
                  {profiles.map((item) => (
                    <button key={item.id} className="case-row" onClick={() => { selectProfile(item.id); setCases(false); }}>
                      <b>{item.name || '未命名'}</b>
                      <span className="muted">{item.year}-{item.month}-{item.day}</span>
                    </button>
                  ))}
                  <button className="case-row" onClick={() => { downloadProfiles(); setCases(false); }}>导出档案</button>
                  <button className="case-row" onClick={() => fileRef.current?.click()}>导入档案</button>
                  <button className="case-row" onClick={() => { setCases(false); dialogRef.current?.showModal(); }}>整理档案</button>
                </div>
              )}
            </div>
            <button className="btn line case-mobile" onClick={() => dialogRef.current?.showModal()}>档案</button>
          </div>
        </div>
        </div>
      </header>
      {drawer && (
        <div className="drawer-back" onClick={() => setDrawer(false)}>
          <nav className="site-drawer" aria-label="全部服务" onClick={(event) => event.stopPropagation()}>
            <header>
              <div><b className="serif">揆象</b><small>全部文化服务</small></div>
              <button type="button" onClick={() => setDrawer(false)} aria-label="关闭">×</button>
            </header>
            <button className="drawer-item" type="button" onClick={() => { setDrawer(false); go('quiet'); }}>
              <span><b>心斋</b><small>静坐片刻</small></span><i>›</i>
            </button>
            <button className="drawer-item" type="button" onClick={() => { setDrawer(false); go('desk'); }}>
              <span><b>首页</b><small>返回揆象</small></span><i>›</i>
            </button>
            {GROUPS.map((group) => (
              <section key={group.id}>
                <h2>{group.label}</h2>
                {group.items.map((item) => (
                  <button className="drawer-item" key={item.id} type="button" onClick={() => { setDrawer(false); go(item.id); }}>
                    <span><b>{DRAWER_LABEL[item.id] ?? item.label}{TESTING.has(item.id) ? ' 测试中' : ''}</b><small>{item.blurb}</small></span>
                    <i>›</i>
                  </button>
                ))}
              </section>
            ))}
            <button className="drawer-item" type="button" onClick={() => { setDrawer(false); go('destiny'); }}>
              <span><b>窥探命运</b><small>DESTINY</small></span>
              <i>›</i>
            </button>
          </nav>
        </div>
      )}
      <nav className="tabbar" aria-label="底部">
        <button type="button" className={page === 'desk' ? 'on' : ''} onClick={() => go('desk')}>首页</button>
        <button type="button" onClick={() => dialogRef.current?.showModal()}>我的</button>
      </nav>
      <main id="main" className={page === 'desk' || page === 'destiny' ? 'content content-home' : 'content'}>
        {page === 'desk' || page === 'destiny' ? children : (
          <div className="frame">
            {current && featureTitle && (
              <p className="crumb">
                <span>{current.label}</span>
                <span>{featureTitle}</span>
              </p>
            )}
            <div className="page-head">
              <h1 className="page-title serif">{page.startsWith('group-') ? current?.label : featureTitle}</h1>
              {page === 'liuyao' && <span className="page-badge">一次占卜</span>}
              {page === 'tarot' && <span className="page-badge">牌阵</span>}
              {page === 'lots' && <span className="page-badge">摇签</span>}
            </div>
            {children}
          </div>
        )}
        <footer className="site-foot">
          <button type="button" className="foot-brand" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={28} />
          </button>
          <p className="foot-bless">愿看盘的人，心安即可。</p>
          <nav className="foot-links" aria-label="站点信息">
            {([
              ['about', '关于'],
              ['guide', '指南'],
              ['faq', '问答'],
              ['method', '口径'],
              ['sitemap', '地图'],
              ['contact', '联系'],
              ['terms', '协议'],
              ['privacy', '隐私'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)}>{label}</button>
            ))}
          </nav>
          <p>本地推算 · 数据不上传</p>
          <p>内容仅供文化参考，不构成医疗、法律或投资建议。</p>
          <p>© {new Date().getFullYear()} 揆象{ICP_NUMBER ? ` · ${ICP_NUMBER}` : ''}</p>
        </footer>
      </main>
      <dialog className="sheet" ref={dialogRef}>
        <header>
          <strong className="serif">档案</strong>
          <button className="btn ghost" onClick={() => dialogRef.current?.close()}>关闭</button>
        </header>
        <div className="body">
          <p className="note">各页共用同一份档案。可以保存、另存、导出或导入，文件只在这台浏览器里。</p>
          <div className="plist">
            {profiles.map((item) => (
              <div key={item.id} className="plist-row">
                <button className="row grow" onClick={() => { selectProfile(item.id); dialogRef.current?.close(); }}>
                  <span>{item.name} · {item.gender === 'male' ? '男' : '女'}</span>
                  <span className="muted">{item.year}-{item.month}-{item.day} {item.hour}:{String(item.minute).padStart(2, '0')}</span>
                </button>
                <button className="btn ghost" onClick={() => removeProfile(item.id)}>删除</button>
              </div>
            ))}
          </div>
          <div className="form-grid mt">
            <label className="field wide">
              备注
              <textarea value={draft.note} onChange={(e) => patchDraft({ note: e.target.value })} />
            </label>
          </div>
        </div>
        <footer>
          <button className="btn line" onClick={saveAsNew}>另存为新档案</button>
          <button className="btn ghost" onClick={downloadProfiles}>导出档案</button>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onImport(file).catch((err: unknown) => {
                window.alert(err instanceof Error ? err.message : '导入失败');
              });
              e.target.value = '';
            }}
          />
        </footer>
      </dialog>
    </div>
  );
}
