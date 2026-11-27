import { useRef, type ReactNode } from 'react';
import { IconAlmanac, IconBazi, IconCompass, IconDesk, IconName, IconQimen, IconZiwei, Mark } from './Mark.tsx';
import { useProfiles } from '../state.tsx';
import type { Profile } from '../lib/profile.ts';

export type PageId = 'desk' | 'bazi' | 'ziwei' | 'qimen' | 'fengshui' | 'almanac' | 'naming';

const NAV: { id: PageId; label: string; icon: ReactNode }[] = [
  { id: 'desk', label: '案头', icon: <IconDesk /> },
  { id: 'bazi', label: '八字', icon: <IconBazi /> },
  { id: 'ziwei', label: '紫微', icon: <IconZiwei /> },
  { id: 'qimen', label: '奇门', icon: <IconQimen /> },
  { id: 'fengshui', label: '风水', icon: <IconCompass /> },
  { id: 'almanac', label: '黄历', icon: <IconAlmanac /> },
  { id: 'naming', label: '起名', icon: <IconName /> },
];

const TITLE: Record<PageId, string> = {
  desk: '案头',
  bazi: '八字',
  ziwei: '紫微',
  qimen: '奇门',
  fengshui: '户型',
  almanac: '黄历',
  naming: '起名',
};

export function Shell({ page, go, children }: { page: PageId; go: (id: PageId) => void; children: ReactNode }) {
  const { profiles, draft, dirty, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="shell">
      <aside className="rail">
        <button className="brand" onClick={() => go('desk')} title="回到案头">
          <Mark />
          <b>揆象</b>
        </button>
        <nav>
          {NAV.map((item) => (
            <button key={item.id} className={`navbtn ${page === item.id ? 'on' : ''}`} onClick={() => go(item.id)}>
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="rail-foot">离线</div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">离线术数排盘</p>
            <h1 className="serif">{TITLE[page]}</h1>
          </div>
          <div className="top-actions">
            {dirty && <span className="dirty">未写入命主</span>}
            <label className="field" style={{ minWidth: 140 }}>
              当前命主
              <select value={draft.id} onChange={(e) => selectProfile(e.target.value)}>
                {profiles.length === 0 && <option value={draft.id}>{draft.name || '未保存'}</option>}
                {profiles.map((item) => (
                  <option key={item.id} value={item.id}>{item.name || '未命名'}</option>
                ))}
              </select>
            </label>
            <button className="btn" onClick={saveDraft}>保存</button>
            <button className="btn-ghost" onClick={() => dialogRef.current?.showModal()}>命主</button>
          </div>
        </header>
        <div className="content">{children}</div>
      </div>
      <dialog className="sheet" ref={dialogRef}>
        <header>
          <strong className="serif">命主</strong>
          <button className="btn-ghost" onClick={() => dialogRef.current?.close()}>关闭</button>
        </header>
        <div className="body">
          <p className="note">命主存在这台浏览器的本地存储里，各页共用同一份出生资料。也可以导出成 JSON 文件带走。</p>
          <div className="plist">
            {profiles.map((item) => (
              <div key={item.id} className="row" style={{ display: 'flex', gap: 8 }}>
                <button className="row" style={{ flex: 1 }} onClick={() => { selectProfile(item.id); dialogRef.current?.close(); }}>
                  <span>{item.name} · {item.gender === 'male' ? '男' : '女'}</span>
                  <span className="muted">{item.year}-{item.month}-{item.day} {item.hour}:{String(item.minute).padStart(2, '0')}</span>
                </button>
                <button className="btn-ghost" onClick={() => removeProfile(item.id)}>删除</button>
              </div>
            ))}
            {profiles.length === 0 && <p className="note">还没有保存的命主。当前案头上的资料仍可继续排盘。</p>}
          </div>
          <div className="form-grid" style={{ marginTop: 14 }}>
            <label className="field wide">
              备注
              <textarea value={draft.note} onChange={(e) => patchDraft({ note: e.target.value })} />
            </label>
          </div>
        </div>
        <footer>
          <button className="btn-line" onClick={saveAsNew}>另存为新命主</button>
          <button className="btn-ghost" onClick={downloadProfiles}>导出 JSON</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}>导入 JSON</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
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
