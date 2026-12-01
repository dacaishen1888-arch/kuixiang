export type AccountUser = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  balance: number;
  offeringSpend: number;
  title: string;
  hasPassword: boolean;
};

export type ServicePhase = 'loading' | 'guest' | 'user' | 'unconfigured';

export type AccountFailure = { ok: false; status: number; error: string; message: string };
export type AccountSuccess<T> = { ok: true; status: number; data: T };
export type AccountResult<T> = AccountSuccess<T> | AccountFailure;

const OFFLINE = '账户服务还没有接通。排盘不受影响，出生时间也不会因此上传。';

export async function accountRequest<T>(path: string, init?: RequestInit): Promise<AccountResult<T>> {
  try {
    const headers = new Headers(init?.headers);
    if (init?.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
    const response = await fetch(path, { ...init, headers, credentials: 'include' });
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('json')) return { ok: false, status: response.status, error: 'unconfigured', message: OFFLINE };
    const data = await response.json() as T & { error?: string; message?: string };
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: data.error ?? 'error',
        message: data.message ?? '没有完成。',
      };
    }
    return { ok: true, status: response.status, data };
  } catch {
    return { ok: false, status: 0, error: 'unconfigured', message: OFFLINE };
  }
}

export async function fetchSession(): Promise<{ phase: Exclude<ServicePhase, 'loading'>; user: AccountUser | null; message: string; checkedInToday: boolean }> {
  const result = await accountRequest<{ user: AccountUser | null; checkedInToday?: boolean }>('/api/auth/session');
  if (!result.ok) {
    if (result.status === 401) return { phase: 'guest', user: null, message: '', checkedInToday: false };
    return { phase: 'unconfigured', user: null, message: result.message, checkedInToday: false };
  }
  return result.data.user
    ? { phase: 'user', user: result.data.user, message: '', checkedInToday: result.data.checkedInToday === true }
    : { phase: 'guest', user: null, message: '', checkedInToday: false };
}
