import { useEffect, useRef } from 'react';
import { useAccount } from '../account.tsx';
import { accountRequest } from '../lib/account-client.ts';
import type { Profile } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';

/** 登录后把本机命例交给账户；账户里已有的命例以账户为准。 */
export function ChartSync() {
  const { user, phase } = useAccount();
  const { profiles, activeId, importProfiles } = useProfiles();
  const synced = useRef('');
  const ready = useRef(false);
  const userId = user?.id ?? '';

  useEffect(() => {
    if (!userId) {
      synced.current = '';
      ready.current = false;
    }
  }, [userId]);

  useEffect(() => {
    if (phase !== 'user' || !userId || synced.current === userId) return;
    synced.current = userId;
    ready.current = false;
    const local = profiles;
    const localActive = activeId;
    void accountRequest<{ profiles: Profile[]; activeId: string | null }>('/api/charts').then(async (result) => {
      if (synced.current !== userId) return;
      if (!result.ok) return;
      if (result.data.profiles.length > 0) importProfiles(result.data.profiles);
      else {
        await accountRequest('/api/charts', {
          method: 'PUT',
          body: JSON.stringify({ profiles: local, activeId: localActive }),
        });
      }
      ready.current = true;
    });
  }, [phase, userId, profiles, activeId, importProfiles]);

  useEffect(() => {
    if (phase !== 'user' || !userId || !ready.current || synced.current !== userId) return;
    const timer = window.setTimeout(() => {
      void accountRequest('/api/charts', {
        method: 'PUT',
        body: JSON.stringify({ profiles, activeId }),
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [phase, userId, profiles, activeId]);
  return null;
}
