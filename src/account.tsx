import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchSession, type AccountUser, type ServicePhase } from './lib/account-client.ts';

type AccountState = {
  phase: ServicePhase;
  user: AccountUser | null;
  message: string;
  refresh: () => Promise<void>;
};

const AccountContext = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<ServicePhase>('loading');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [message, setMessage] = useState('');

  async function refresh() {
    const next = await fetchSession();
    setPhase(next.phase);
    setUser(next.user);
    setMessage(next.message);
  }

  useEffect(() => {
    let alive = true;
    void fetchSession().then((next) => {
      if (!alive) return;
      setPhase(next.phase);
      setUser(next.user);
      setMessage(next.message);
    });
    return () => { alive = false; };
  }, []);

  const value = useMemo(() => ({ phase, user, message, refresh }), [phase, user, message]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountState {
  const value = useContext(AccountContext);
  if (!value) throw new Error('账户状态还没有准备好');
  return value;
}
