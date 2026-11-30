import { useMemo, useRef, type ReactNode } from 'react';
import { dayPage } from '../lib/almanac.ts';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { LogoMark } from './Logo.tsx';

export type PageId = 'desk' | 'bazi' | 'ziwei' | 'qimen' | 'lots' | 'dreams' | 'naming' | 'match' | 'almanac' | 'fengshui' | 'liuyao' | 'tarot' | 'zodiac';

const LEFT: { id: PageId; label: string }[] = [
  { id: 'bazi', label: '八字' },
  { id: 'ziwei', label: '紫微' },
  { id: 'qimen', label: '奇门' },
  { id: 'lots', label: '灵签' },
  { id: 'dreams', label: '解梦' },
  { id: 'naming', label: '起名' },
];
const RIGHT: { id: PageId; label: string }[] = [
  { id: 'match', label: '合婚' },
  { id: 'almanac', label: '黄历' },
  { id: 'fengshui', label: '户型' },
  { id: 'liuyao', label: '六爻' },
  { id: 'tarot', label: '塔罗' },
  { id: 'zodiac', label: '星座' },
];

const TITLE: Record<PageId, string> = {
  desk: '案头',
  bazi: '八字',
  ziwei: '紫微',
  qimen: '奇门',
  lots: '灵签',
  dreams: '解梦',
  naming: '起名',
  match: '合婚',
  almanac: '黄历',
  fengshui: '户型',
  liuyao: '六爻',
  tarot: '塔罗',
  zodiac: '星座',
};

export function Shell({ page, go, children }: { page: PageId; go: (id: PageId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);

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

  function tabs(items: { id: PageId; label: string }[]) {
    return items.map((item) => (
      <button
        key={item.id}
        className={`tab ${page === item.id ? 'on' : ''}`}
        aria-current={page === item.id ? 'page' : undefined}
        onClick={() => go(item.id)}
      >
        {item.label}
      </button>
    ));
  }

  return (
    <div className="shell">
      <Backdrop />
      <header className="topnav">
        <div className="today-wrap">
          <button className="today-card" onClick={() => go('almanac')}>
            <span>今日黄历</span>
            <b className="serif">{today.lunarText.replace(/^.*年/, '')}</b>
            <em>宜 {today.yi.slice(0, 2).join(' · ') || '—'}</em>
          </button>
          <button className="lot-btn" onClick={() => go('lots')} aria-label="灵签">签</button>
        </div>
        <nav className="tabrow left" aria-label="排盘">
          {tabs(LEFT)}
        </nav>
        <button className="plaque" onClick={() => go('desk')} aria-label="揆象，回到案头">
          <LogoMark size={52} spin />
          <span className="plaque-copy">
            <strong className="serif">揆象</strong>
            <em>KUI XIANG</em>
          </span>
          <i className="plaque-seal serif" aria-hidden="true">象</i>
        </button>
        <nav className="tabrow right" aria-label="日用">
          {tabs(RIGHT)}
        </nav>
        <div className="top-actions">
          {dirty && <span className="dirty">未保存</span>}
          <select className="nav-select" value={draft.id} aria-label="当前命例" onChange={(e) => selectProfile(e.target.value)}>
            {profiles.length === 0 && <option value={draft.id}>{draft.name || '未保存'}</option>}
            {profiles.map((item) => (
              <option key={item.id} value={item.id}>{item.name || '未命名'}</option>
            ))}
          </select>
          <button className="btn" onClick={saveDraft}>保存</button>
          <button className="btn line" onClick={() => dialogRef.current?.showModal()}>命例</button>
        </div>
      </header>
      <main className={page === 'desk' ? 'content content-home' : 'content'}>
        {page === 'desk' ? children : (
          <div className="frame">
            <h1 className="page-title serif">{TITLE[page]}</h1>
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
            {profiles.length === 0 && <p className="note">还没有保存的命例。</p>}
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
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>导入档案</button>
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
