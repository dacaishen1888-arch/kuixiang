import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { dayPage } from '../lib/almanac.ts';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { LogoLockup } from './Logo.tsx';
import { useAccount } from '../account.tsx';
import { AccountPage } from '../pages/MemberPages.tsx';
import { ICP_NUMBER } from '../lib/site.ts';
import { GROUPS, PAGE_TITLE, activeGroup, isGroupRoute, type RouteId } from './nav-data.ts';

export type { PageId } from './nav-data.ts';

export function Shell({ page, go, children }: { page: RouteId; go: (id: RouteId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const { user } = useAccount();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [cases, setCases] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem('kuixiang-sound') === 'on');
  const [authOpen, setAuthOpen] = useState(false);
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

  function openGroup(id: string) {
    const slug = GROUPS.find((group) => group.id === id)?.slug;
    if (slug) go(`group-${slug}`);
  }

  return (
    <div className="shell">
      <a className="skip" href="#main">跳到正文</a>
      <Backdrop prominent={page === 'desk'} />
      <header className="glassbar" ref={menuRef}>
        <div className="edge-pair">
          <button className={`today-mini ${page === 'almanac' ? 'on' : ''}`} aria-current={page === 'almanac' ? 'page' : undefined} onClick={() => go('almanac')}>
            <small>今日黄历</small>
            <b className="serif">{today.lunarText.replace(/^.*年/, '')}</b>
            <span>宜 {today.yi.slice(0, 2).join(' · ') || '—'}<i className="today-ji"> · 忌 {today.ji.slice(0, 1).join('') || '—'}</i></span>
          </button>
          <button className={`lot-edge ${page === 'lots' ? 'on' : ''}`} aria-current={page === 'lots' ? 'page' : undefined} onClick={() => go('lots')}>签</button>
        </div>
        <nav className="center-nav" aria-label="分组">
          <div className="groups">
            {GROUPS.slice(0, 2).map((group) => (
              <div className="nav-slot" key={group.id}>
                <button
                  className={`group-btn ${current?.id === group.id ? 'on' : ''}`}
                  aria-current={current?.id === group.id ? 'page' : undefined}
                  aria-expanded={undefined}
                  onClick={() => openGroup(group.id)}
                >
                  {group.label}
                </button>
                <div className="flyout" role="group" aria-label={group.label}>
                  {group.items.map((item) => (
                    <button key={item.id} type="button" onClick={() => go(item.id)}>
                      <b>{item.label}</b>
                      <span>{item.blurb}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button className="brand plaque" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={40} />
          </button>
          <div className="groups groups-end">
            {GROUPS.slice(2).map((group) => (
              <div className="nav-slot" key={group.id}>
                <button
                  className={`group-btn ${current?.id === group.id ? 'on' : ''}`}
                  aria-current={current?.id === group.id ? 'page' : undefined}
                  onClick={() => openGroup(group.id)}
                >
                  {group.label}
                </button>
                <div className="flyout" role="group" aria-label={group.label}>
                  {group.items.map((item) => (
                    <button key={item.id} type="button" onClick={() => go(item.id)}>
                      <b>{item.label}</b>
                      <span>{item.blurb}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </nav>
        <div className="glass-right">
            <button className={`btn line account-chip ${page === 'account' ? 'on' : ''}`} onClick={() => user ? go('account') : setAuthOpen(true)}>
              {user ? user.displayName : '登录'}
            </button>
            <div className="cases">
              <button className="btn line" aria-expanded={cases} onClick={() => setCases((value) => !value)}>
                我的命例{dirty ? ' · 未保存' : ''}
              </button>
              {cases && (
                <div className="case-menu" role="menu">
                  <button className="btn" onClick={() => { saveDraft(); setCases(false); }}>保存</button>
                  {profiles.map((item) => (
                    <button key={item.id} className="case-row" onClick={() => { selectProfile(item.id); setCases(false); }}>
                      <b>{item.name || '未命名'}</b>
                      <span className="muted">{item.year}-{item.month}-{item.day}</span>
                    </button>
                  ))}
                  <button className="case-row" onClick={() => { downloadProfiles(); setCases(false); }}>导出档案</button>
                  <button className="case-row" onClick={() => fileRef.current?.click()}>导入档案</button>
                  <button className="case-row" onClick={() => { setCases(false); dialogRef.current?.showModal(); }}>整理命例</button>
                </div>
              )}
            </div>
            <button className="btn line case-mobile" onClick={() => dialogRef.current?.showModal()}>命例</button>
        </div>
      </header>
      <button className="invite-fab" type="button" onClick={() => go('invite')}>邀</button>
      {authOpen && (
        <div className="modal-back" role="presentation" onClick={() => setAuthOpen(false)}>
          <div role="dialog" aria-label="登录或注册" onClick={(event) => event.stopPropagation()}>
            <AccountPage go={go} dialog onClose={() => setAuthOpen(false)} />
          </div>
        </div>
      )}
      <nav className="tabbar" aria-label="分组">
        <button className={page === 'almanac' ? 'on' : ''} aria-current={page === 'almanac' ? 'page' : undefined} onClick={() => go('almanac')}>黄历</button>
        {GROUPS.map((group) => (
          <button
            key={group.id}
            className={current?.id === group.id ? 'on' : ''}
            aria-current={current?.id === group.id ? 'page' : undefined}
            onClick={() => openGroup(group.id)}
          >
            {group.label}
          </button>
        ))}
      </nav>
      <main id="main" className={page === 'desk' ? 'content content-home' : 'content'}>
        <div key={page} className="page-enter">
        {page === 'desk' ? children : (
          <div className="frame">
            {current && featureTitle && (
              <p className="crumb">
                <button type="button" onClick={() => go(`group-${current.slug}`)}>{current.label}</button>
                <span>{featureTitle}</span>
              </p>
            )}
            <h1 className="page-title serif">{page.startsWith('group-') ? current?.label : featureTitle}</h1>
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
              ['palm', '相手'],
              ['offering', '献案'],
              ['account', '账户'],
              ['about', '关于'],
              ['guide', '指南'],
              ['faq', '问答'],
              ['sitemap', '地图'],
              ['contact', '联系'],
              ['terms', '用户协议'],
              ['privacy', '隐私说明'],
              ['method', '算法说明'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => go(id)}>{label}</button>
            ))}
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
            }}
          >
            {sound ? '仪式音效开' : '仪式音效关'}
          </button>
          <p>© {new Date().getFullYear()} 揆象{ICP_NUMBER ? ` · ${ICP_NUMBER}` : ''}</p>
        </footer>
      </main>
      <dialog className="sheet" ref={dialogRef}>
        <header>
          <strong className="serif">命例</strong>
          <button className="btn ghost" onClick={() => dialogRef.current?.close()}>关闭</button>
        </header>
        <div className="body">
          <p className="note">各页共用同一份命例，可以导出档案带走。</p>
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
          <button className="btn line" onClick={saveAsNew}>另存为新命例</button>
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
