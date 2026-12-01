import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { LogoLockup } from './Logo.tsx';
import { useAccount } from '../account.tsx';
import { accountRequest } from '../lib/account-client.ts';
import { CHECKIN_CREDITS } from '../lib/account-model.ts';
import { ICP_NUMBER } from '../lib/site.ts';
import { GROUPS, PAGE_TITLE, activeGroup, isGroupRoute, type RouteId } from './nav-data.ts';

export type { PageId } from './nav-data.ts';

function AlmanacSeal() {
  const { phase, checkedInToday, refresh } = useAccount();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [note, setNote] = useState('');
  const signed = done || (phase === 'user' && checkedInToday);

  async function onSeal() {
    if (busy || phase === 'loading') return;
    if (phase !== 'user') {
      setNote(phase === 'unconfigured'
        ? '账户服务还没有接通。这一签没有记下，象筹也不会增加。'
        : '先登录，再记今日这一签。未登录不会入账。');
      return;
    }
    setBusy(true);
    const result = await accountRequest('/api/checkin', { method: 'POST', body: '{}' });
    setBusy(false);
    if (result.ok) {
      setDone(true);
      setNote(`这一签已记下，${CHECKIN_CREDITS} 枚象筹已入账。`);
      await refresh();
      return;
    }
    if (result.status === 409) {
      setDone(true);
      setNote(result.message);
      return;
    }
    setNote(result.message);
  }

  return (
    <>
      <button
        type="button"
        className={`today-seal${signed ? ' is-done' : ''}`}
        aria-pressed={signed}
        aria-label={signed ? '今日这一签已记下' : '记今日这一签'}
        disabled={busy || phase === 'loading'}
        onClick={() => void onSeal()}
      >
        签
      </button>
      {note && <span className="today-seal-note" role="status">{note}</span>}
    </>
  );
}

export function Shell({ page, go, children }: { page: RouteId; go: (id: RouteId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const { user } = useAccount();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [cases, setCases] = useState(false);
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
    function onOpenCases() {
      const dialog = dialogRef.current;
      if (dialog && !dialog.open) dialog.showModal();
    }
    window.addEventListener('kuixiang-open-cases', onOpenCases);
    return () => window.removeEventListener('kuixiang-open-cases', onOpenCases);
  }, []);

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
        <div className="today-pair">
          <button type="button" className={`today-entry${page === 'almanac' ? ' on' : ''}`} aria-current={page === 'almanac' ? 'page' : undefined} aria-label="今日黄历，每日宜忌，十二时辰" onClick={() => go('almanac')}>
            <svg className="today-icon" viewBox="0 0 32 32" aria-hidden="true">
              <path d="M8 6h16v20H8zM8 12h16M12 4v4M20 4v4" />
            </svg>
            <span className="today-copy">
              <b>今日黄历</b>
              <small>每日宜忌 · 十二时辰</small>
            </span>
          </button>
          <AlmanacSeal />
        </div>
        <nav className="center-nav" aria-label="分组">
          <div className="groups">
            {GROUPS.slice(0, 2).map((group) => (
              <button
                key={group.id}
                className={`group-btn ${current?.id === group.id ? 'on' : ''}`}
                aria-current={current?.id === group.id ? 'page' : undefined}
                onClick={() => openGroup(group.id)}
              >
                {group.label}
              </button>
            ))}
          </div>
          <button className="brand plaque" onClick={() => go('desk')} aria-label="揆象，回到首页">
            <LogoLockup mark={40} />
          </button>
          <div className="groups">
            {GROUPS.slice(2).map((group) => (
              <button
                key={group.id}
                className={`group-btn ${current?.id === group.id ? 'on' : ''}`}
                aria-current={current?.id === group.id ? 'page' : undefined}
                onClick={() => openGroup(group.id)}
              >
                {group.label}
              </button>
            ))}
          </div>
        </nav>
        <div className="glass-right">
            <button className={`btn line account-chip ${page === 'account' ? 'on' : ''}`} onClick={() => go('account')}>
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
