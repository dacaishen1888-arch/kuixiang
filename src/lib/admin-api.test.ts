import { describe, expect, it } from 'vitest';
import { handleAccountRequest, type AccountDeps } from './account-api.ts';
import { createMemoryStore } from './account-store.ts';

function deps(extra?: Partial<AccountDeps>): AccountDeps {
  return {
    store: createMemoryStore(),
    pepper: 'test-pepper',
    bootstrapToken: 'bootstrap-token',
    now: () => 1_700_000_000_000,
    iterations: 1_000,
    ...extra,
  };
}

function post(path: string, body: unknown, init?: { cookie?: string; authorization?: string }) {
  const headers = new Headers({ 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' });
  if (init?.cookie) headers.set('cookie', `kx_session=${init.cookie}`);
  if (init?.authorization) headers.set('authorization', init.authorization);
  return new Request(`https://kuixiang.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

function sessionOf(response: Response): string {
  const cookie = response.headers.get('set-cookie') ?? '';
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('Secure');
  expect(cookie).toContain('SameSite=Lax');
  const match = /kx_session=([^;]+)/.exec(cookie);
  if (!match?.[1]) throw new Error('missing session');
  return match[1];
}

describe('管理员', () => {
  it('注册登录后，非管理员访问管理接口得到 403，管理员可以开户、入账并看到流水', async () => {
    const env = deps();
    const registered = await handleAccountRequest(post('/api/auth/register', {
      email: 'reader@kuixiang.test', password: 'reader-pass', displayName: '读者',
    }), env);
    expect(registered.status).toBe(201);
    const reader = sessionOf(registered);
    const logged = await handleAccountRequest(post('/api/auth/login', {
      login: 'reader@kuixiang.test', password: 'reader-pass',
    }), env);
    expect(logged.status).toBe(200);
    const denied = await handleAccountRequest(new Request('https://kuixiang.test/api/admin/users', {
      headers: { cookie: `kx_session=${reader}` },
    }), env);
    expect(denied.status).toBe(403);

    const boot = await handleAccountRequest(post('/api/admin/bootstrap', {
      username: 'keeper', password: 'keeper-pass-1',
    }, { authorization: 'Bearer bootstrap-token' }), env);
    expect(boot.status).toBe(201);
    const again = await handleAccountRequest(post('/api/admin/bootstrap', {
      username: 'other', password: 'keeper-pass-2',
    }, { authorization: 'Bearer bootstrap-token' }), env);
    expect(again.status).toBe(409);
    const badToken = await handleAccountRequest(post('/api/admin/bootstrap', {
      username: 'other', password: 'keeper-pass-2',
    }, { authorization: 'Bearer wrong' }), env);
    expect(badToken.status).toBe(403);

    const adminLogin = await handleAccountRequest(post('/api/auth/login', {
      login: 'keeper', password: 'keeper-pass-1',
    }), env);
    expect(adminLogin.status).toBe(200);
    const admin = sessionOf(adminLogin);
    const created = await handleAccountRequest(post('/api/admin/users', {
      phone: '13800138000', password: 'phone-pass-1', balance: 500, note: '开户赠送',
    }, { cookie: admin }), env);
    expect(created.status).toBe(201);
    const createdBody = await created.json() as { user: { id: string; balance: number } };
    expect(createdBody.user.balance).toBe(500);

    const topped = await handleAccountRequest(post(`/api/admin/users/${createdBody.user.id}/adjust`, {
      delta: -120, note: '更正一笔',
    }, { cookie: admin }), env);
    expect(topped.status).toBe(200);
    expect((await topped.json() as { balance: number }).balance).toBe(380);

    const missingNote = await handleAccountRequest(post(`/api/admin/users/${createdBody.user.id}/adjust`, {
      delta: 10,
    }, { cookie: admin }), env);
    expect(missingNote.status).toBe(400);

    const log = await handleAccountRequest(new Request('https://kuixiang.test/api/admin/log', {
      headers: { cookie: `kx_session=${admin}` },
    }), env);
    expect(log.status).toBe(200);
    const entries = (await log.json() as { entries: Array<{ note: string; amount: number }> }).entries;
    expect(entries.some((row) => row.note === '更正一笔' && row.amount === -120)).toBe(true);
    expect(entries.some((row) => row.note === '开户赠送' && row.amount === 500)).toBe(true);

    const readerLog = await handleAccountRequest(new Request('https://kuixiang.test/api/admin/log', {
      headers: { cookie: `kx_session=${reader}` },
    }), env);
    expect(readerLog.status).toBe(403);
  });
});
