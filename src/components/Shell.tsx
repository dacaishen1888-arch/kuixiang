import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { dayPage } from '../lib/almanac.ts';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { LogoMark } from './Logo.tsx';
import { NavGlyph } from './NavGlyph.tsx';
import { GROUPS, PAGE_TITLE, groupOf, type PageId } from './nav-data.ts';

export type { PageId } from './nav-data.ts';

export function Shell({ page, go, children }: { page: PageId; go: (id: PageId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [cases, setCases] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [drawerGroup, setDrawerGroup] = useState<string | null>(null);
  const hoverable = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches, []);
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);
  const currentGroup = groupOf(page);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(null);
      setCases(false);
      setDrawer(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setOpen(null);
    setDrawer(false);
    setCases(false);
  }, [page]);

  useEffect(() => {
    if (!drawer) return;
    const y = window.scrollY;
    document.body.classList.add('nav-lock');
    document.body.style.top = `-${y}px`;
    const node = drawerGroup ? document.getElementById(`drawer-${drawerGroup}`) : null;
    node?.scrollIntoView({ block: 'start' });
    return () => {
      document.body.classList.remove('nav-lock');
      document.body.style.top = '';
      window.scrollTo(0, y);
    };
  }, [drawer, drawerGroup]);

  function openDrawer(group?: string) {
    setDrawerGroup(group ?? null);
    setDrawer(true);
  }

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

  function choose(id: PageId) {
    go(id);
    setOpen(null);
    setDrawer(false);
  }

  return (
    <div className="shell">
      <Backdrop prominent={page === 'desk'} />
      <header className="glassbar">
        <button className="brand plaque" onClick={() => choose('desk')} aria-label="揆象，回到首页">
          <LogoMark size={40} spin />
          <span className="plaque-copy">
            <strong className="serif">揆象</strong>
            <em>KUI XIANG</em>
          </span>
        </button>
        <nav className="groups" aria-label="分组" ref={menuRef}>
          {GROUPS.map((group) => (
            <div
              className="group"
              key={group.id}
              onMouseEnter={() => { if (hoverable) setOpen(group.id); }}
              onMouseLeave={() => { if (hoverable) setOpen((cur) => (cur === group.id ? null : cur)); }}
            >
              <button
                className={`group-btn ${currentGroup === group.id ? 'on' : ''}`}
                aria-expanded={open === group.id}
                aria-controls={`mega-${group.id}`}
                onClick={() => setOpen((cur) => (cur === group.id ? null : group.id))}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setOpen(group.id);
                    window.setTimeout(() => document.getElementById(`mega-${group.id}`)?.querySelector('button')?.focus(), 0);
                  }
                }}
              >
                {group.label}
              </button>
              {open === group.id && (
                <div className="mega" id={`mega-${group.id}`} role="menu">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      role="menuitem"
                      className={`mega-card ${page === item.id ? 'on' : ''}`}
                      onClick={() => choose(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          setOpen(null);
                          (event.currentTarget.parentElement?.previousElementSibling as HTMLButtonElement | null)?.focus();
                        }
                      }}
                    >
                      <NavGlyph id={item.id} />
                      <span>
                        <b className="serif">{item.label}</b>
                        <small>{item.blurb}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="glass-right">
          <button className="today-mini" onClick={() => choose('almanac')}>
            <b className="serif">{today.lunarText.replace(/^.*年/, '')}</b>
            <span>宜 {today.yi.slice(0, 2).join(' · ') || '—'} · 忌 {today.ji.slice(0, 1).join('') || '—'}</span>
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
          <button className="menu-toggle" aria-label="打开菜单" onClick={() => openDrawer()}>
            <span className="burger" aria-hidden="true" />
          </button>
        </div>
      </header>
      <nav className="tabbar" aria-label="分组">
        {GROUPS.map((group) => (
          <button
            key={group.id}
            className={currentGroup === group.id ? 'on' : ''}
            onClick={() => openDrawer(group.id)}
          >
            {group.label}
          </button>
        ))}
      </nav>
      {drawer && (
        <div className="drawer-back" onClick={() => setDrawer(false)}>
          <aside className="drawer" role="dialog" aria-label="菜单" onClick={(event) => event.stopPropagation()}>
            <header>
              <strong className="serif">揆象</strong>
              <button className="btn ghost" onClick={() => setDrawer(false)}>关闭</button>
            </header>
            <button className="drawer-case" onClick={() => { setDrawer(false); dialogRef.current?.showModal(); }}>
              我的命例{dirty ? ' · 未保存' : ''}
            </button>
            {GROUPS.map((group) => (
              <section key={group.id} id={`drawer-${group.id}`}>
                <h2>{group.label}</h2>
                {group.items.map((item) => (
                  <button key={item.id} className={page === item.id ? 'on' : ''} onClick={() => choose(item.id)}>
                    <NavGlyph id={item.id} />
                    <span><b>{item.label}</b><small>{item.blurb}</small></span>
                  </button>
                ))}
              </section>
            ))}
          </aside>
        </div>
      )}
      <main className={page === 'desk' ? 'content content-home' : 'content'}>
        {page === 'desk' ? children : (
          <div className="frame">
            <h1 className="page-title serif">{PAGE_TITLE[page]}</h1>
            {children}
          </div>
        )}
      </main>
      <dialog className="sheet" ref={dialogRef}>
        <header>
          <strong className="serif">命例</strong>
          <button className="btn ghost" onClick={() => dialogRef.current?.close()}>关闭</button>
        </header>
        <div className="body">
          <p className="note">命例只存在你的浏览器里，各页共用。可以导出档案带走。</p>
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
