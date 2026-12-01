import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { normalizeProfile, SAMPLE_PROFILE, type Profile } from './lib/profile.ts';

const KEY = 'kuixiang.profiles.v1';

type Store = { profiles: Profile[]; activeId: string | null };

type Ctx = {
  profiles: Profile[];
  activeId: string | null;
  draft: Profile;
  dirty: boolean;
  patchDraft: (patch: Partial<Profile>) => void;
  selectProfile: (id: string) => void;
  saveDraft: () => void;
  saveAsNew: () => void;
  removeProfile: (id: string) => void;
  importProfiles: (profiles: Profile[]) => void;
  addProfile: (seed: Partial<Profile>) => Profile;
};

const ProfileContext = createContext<Ctx | null>(null);

function readStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { profiles: [SAMPLE_PROFILE], activeId: SAMPLE_PROFILE.id };
    const parsed = JSON.parse(raw) as { profiles?: Partial<Profile>[]; activeId?: string };
    const profiles = (parsed.profiles ?? []).map((item) => normalizeProfile(item)).filter((item) => item.id);
    if (!profiles.length) return { profiles: [SAMPLE_PROFILE], activeId: SAMPLE_PROFILE.id };
    const activeId = profiles.some((item) => item.id === parsed.activeId) ? (parsed.activeId ?? profiles[0].id) : profiles[0].id;
    return { profiles, activeId };
  } catch {
    return { profiles: [SAMPLE_PROFILE], activeId: SAMPLE_PROFILE.id };
  }
}

function sameWork(a: Profile, b: Profile): boolean {
  const { note: _na, ...restA } = a;
  const { note: _nb, ...restB } = b;
  return JSON.stringify(restA) === JSON.stringify(restB) && a.note === b.note;
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readStore(), []);
  const [profiles, setProfiles] = useState<Profile[]>(initial.profiles);
  const [activeId, setActiveId] = useState<string | null>(initial.activeId);
  const [draft, setDraft] = useState<Profile>(() => profiles.find((item) => item.id === initial.activeId) ?? profiles[0]);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ profiles, activeId }));
  }, [profiles, activeId]);

  const saved = profiles.find((item) => item.id === draft.id);
  const dirty = !saved || !sameWork(saved, draft);

  const value = useMemo<Ctx>(() => ({
    profiles,
    activeId,
    draft,
    dirty,
    patchDraft: (patch) => setDraft((prev) => normalizeProfile({ ...prev, ...patch })),
    selectProfile: (id) => {
      const found = profiles.find((item) => item.id === id);
      if (!found) return;
      setActiveId(id);
      setDraft(found);
    },
    saveDraft: () => {
      setProfiles((prev) => {
        const exists = prev.some((item) => item.id === draft.id);
        return exists ? prev.map((item) => (item.id === draft.id ? draft : item)) : [...prev, draft];
      });
      setActiveId(draft.id);
    },
    saveAsNew: () => {
      const created = normalizeProfile({ ...draft, id: crypto.randomUUID(), name: draft.name === '示例' ? '新命主' : draft.name });
      setProfiles((prev) => [...prev, created]);
      setActiveId(created.id);
      setDraft(created);
    },
    removeProfile: (id) => {
      const next = profiles.filter((item) => item.id !== id);
      setProfiles(next);
      if (activeId === id) {
        if (next[0]) {
          setActiveId(next[0].id);
          setDraft(next[0]);
        } else {
          setActiveId(null);
        }
      }
    },
    addProfile: (seed) => {
      const created = normalizeProfile({ ...seed, id: crypto.randomUUID(), name: seed.name || '未命名' });
      setProfiles((prev) => [...prev, created]);
      return created;
    },
    importProfiles: (incoming) => {
      const clean = incoming.map((item) => normalizeProfile(item));
      if (!clean.length) return;
      setProfiles(clean);
      setActiveId(clean[0].id);
      setDraft(clean[0]);
    },
  }), [profiles, activeId, draft, dirty]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfiles(): Ctx {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('命主数据尚未就绪');
  return ctx;
}
