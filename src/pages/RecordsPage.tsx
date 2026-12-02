import { useRef } from 'react';
import { BirthForm } from '../components/BirthForm.tsx';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';

export function RecordsPage() {
  const { profiles, draft, selectProfile, saveDraft, saveAsNew, removeProfile, importProfiles, patchDraft } = useProfiles();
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
    <div className="stack records-sheet">
      <p className="lede">这一份档案存在这台浏览器。姓名、性别、历法和出生地会带到各页排盘。</p>
      <div className="panel stack">
        <h2 className="serif">出生资料</h2>
        <BirthForm value={draft} onChange={patchDraft} />
        <p className="note">改完日期后，各页会按这份档案重算。城市可以搜索。</p>
        <button className="btn gold" type="button" onClick={saveDraft}>保存档案</button>
      </div>
      <div className="panel stack">
        <div className="plist">
          {profiles.map((item) => (
            <div key={item.id} className="plist-row">
              <button className="row grow" type="button" onClick={() => selectProfile(item.id)}>
                <span>{item.name} · {item.gender === 'male' ? '男' : '女'}</span>
                <span className="muted">{item.year}-{item.month}-{item.day} {item.hour}:{String(item.minute).padStart(2, '0')}</span>
              </button>
              <button className="btn ghost" type="button" onClick={() => removeProfile(item.id)}>删除</button>
            </div>
          ))}
        </div>
        <label className="field">
          备注
          <textarea value={draft.note} onChange={(event) => patchDraft({ note: event.target.value })} />
        </label>
        <div className="actions">
          <button className="btn" type="button" onClick={saveDraft}>保存当前</button>
          <button className="btn line" type="button" onClick={saveAsNew}>另存为新命例</button>
          <button className="btn ghost" type="button" onClick={downloadProfiles}>导出档案</button>
          <button className="btn ghost" type="button" onClick={() => fileRef.current?.click()}>导入档案</button>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void onImport(file).catch((err: unknown) => {
                window.alert(err instanceof Error ? err.message : '导入失败');
              });
              event.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
