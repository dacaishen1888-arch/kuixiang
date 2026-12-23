export type AccountUser = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  balance: number;
  offeringSpend: number;
  title: string;
  hasPassword: boolean;
  boardName?: 'mask' | 'nick';
  role?: 'user' | 'admin';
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

/** 去掉空格与 +86 前缀，得到 11 位手机号（不合法时原样返回清洗结果）。 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.indexOf('+86') === 0) return digits.slice(3);
  if (digits.indexOf('86') === 0 && digits.length === 13) return digits.slice(2);
  return digits.replace(/\+/g, '');
}

export function isValidPhone(raw: string): boolean {
  return /^1\d{10}$/.test(normalizePhone(raw));
}

export const SMS_UNCONFIGURED_TEXT = '短信暂未开通，请先用邮箱验证码或密码登录。';

/** 把短信相关失败统一成友好文案；未开通时必须出现「短信暂未开通」。 */
export function smsFailureMessage(failure: AccountFailure): string {
  if (failure.error === 'sms_unconfigured' || (failure.message.indexOf('短信') >= 0 && failure.status >= 500)) {
    return SMS_UNCONFIGURED_TEXT;
  }
  if (failure.error === 'unconfigured') return SMS_UNCONFIGURED_TEXT;
  return failure.message || '验证码没有发出去，请稍后再试。';
}

/** 请求短信验证码。未配置短信服务时返回 sms_unconfigured 失败，不抛错。 */
export async function requestSmsCode(phone: string): Promise<AccountResult<{ ok?: boolean; message?: string }>> {
  return accountRequest('/api/auth/sms/request', {
    method: 'POST',
    body: JSON.stringify({ phone: normalizePhone(phone) }),
  });
}

/** 下载 CSV（后台订单导出）。接口未就绪/返回 JSON 错误时给出友好提示，不崩页面。 */
export async function downloadCsv(path: string, filename: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const response = await fetch(path, { credentials: 'include' });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || type.indexOf('json') >= 0) {
      let message = '导出没有完成，接口可能还没有就绪。';
      try {
        const data = await response.json() as { message?: string };
        if (data.message) message = data.message;
      } catch { /* 非 JSON 响应，保留默认文案 */ }
      return { ok: false, message };
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true };
  } catch {
    return { ok: false, message: '导出没有完成，请检查网络后重试。' };
  }
}

export async function fetchSession(): Promise<{ phase: Exclude<ServicePhase, 'loading'>; user: AccountUser | null; message: string; smsEnabled: boolean }> {
  const result = await accountRequest<{ user: AccountUser | null; smsEnabled?: boolean }>('/api/auth/session');
  if (!result.ok) {
    if (result.status === 401 || result.status !== 503) return { phase: 'guest', user: null, message: '', smsEnabled: false };
    return { phase: 'unconfigured', user: null, message: result.message, smsEnabled: false };
  }
  const smsEnabled = Boolean(result.data.smsEnabled);
  return result.data.user
    ? { phase: 'user', user: result.data.user, message: '', smsEnabled }
    : { phase: 'guest', user: null, message: '', smsEnabled };
}
