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

function get(path: string, cookie?: string) {
  const headers = new Headers();
  if (cookie) headers.set('cookie', `kx_session=${cookie}`);
  return new Request(`https://kuixiang.test${path}`, { headers });
}

function put(path: string, body: unknown, cookie?: string) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (cookie) headers.set('cookie', `kx_session=${cookie}`);
  return new Request(`https://kuixiang.test${path}`, { method: 'PUT', headers, body: JSON.stringify(body) });
}

async function makeAdmin(env: AccountDeps): Promise<{ cookie: string; id: string }> {
  const boot = await handleAccountRequest(post('/api/admin/bootstrap', {
    username: 'keeper', password: 'keeper-pass-1',
  }, { authorization: 'Bearer bootstrap-token' }), env);
  expect(boot.status).toBe(201);
  const login = await handleAccountRequest(post('/api/auth/login', {
    login: 'keeper', password: 'keeper-pass-1',
  }), env);
  expect(login.status).toBe(200);
  const body = await login.clone().json() as { user: { id: string } };
  return { cookie: sessionOf(login), id: body.user.id };
}

describe('后台订单/内容/审计/封禁', () => {
  it('非管理员全线 403；订单筛选分页与 CSV；内容覆盖与回退；封禁失效；重置密码只回一次；审计齐全', async () => {
    const now = 1_700_000_000_000; // 上海 2023-11-15 06:13
    const env = deps({ now: () => now });
    const registered = await handleAccountRequest(post('/api/auth/register', {
      email: 'reader@kuixiang.test', password: 'reader-pass', displayName: '读者',
    }), env);
    const reader = sessionOf(registered);
    const readerId = ((await registered.clone().json()) as { user: { id: string } }).user.id;
    const admin = await makeAdmin(env);

    for (const req of [
      get('/api/admin/orders', reader),
      get('/api/admin/orders/export', reader),
      get('/api/admin/stats', reader),
      get('/api/admin/content', reader),
      put('/api/admin/content', { key: 'lot.1.poem', value: 'x' }, reader),
      get('/api/admin/audit', reader),
      get('/api/admin/orders'),
      get('/api/admin/stats'),
    ]) {
      expect((await handleAccountRequest(req, env)).status).toBe(403);
    }

    const created = await handleAccountRequest(post('/api/admin/users', {
      phone: '13800138000', password: 'phone-pass-1', balance: 500, note: '开户赠送',
    }, { cookie: admin.cookie }), env);
    expect(created.status).toBe(201);
    const createdId = ((await created.json()) as { user: { id: string } }).user.id;
    const adjusted = await handleAccountRequest(post(`/api/admin/users/${createdId}/adjust`, {
      delta: 100, note: '活动补发',
    }, { cookie: admin.cookie }), env);
    expect(adjusted.status).toBe(200);

    const order = async (userId: string, cashCents: number, meta: string, createdAt: number, settle: boolean) => {
      const id = crypto.randomUUID();
      await env.store.insertOrder({
        id, userId, sku: 'honor-plaque', productId: 'honor-plaque', amountCents: 3600, points: 0,
        cashCents, creditUsed: 0, couponOffCents: 0, meta, expiresAt: createdAt + 86_400_000,
        status: 'pending', provider: null, providerRef: null, createdAt,
      });
      if (settle) {
        expect(await env.store.settleOrder({ orderId: id, providerRef: `ref-${id}`, ledgerId: crypto.randomUUID(), now: createdAt + 1000 })).toBe('settled');
      }
      return id;
    };
    const paidToday = await order(createdId, 1234, '备注,"引号"', now - 1000, true);
    const pendingToday = await order(createdId, 500, '', now - 2000, false);
    await order(readerId, 300, '旧单', now - 40 * 86_400_000, true);

    const list = await handleAccountRequest(get('/api/admin/orders', admin.cookie), env);
    expect(list.status).toBe(200);
    const listBody = await list.json() as {
      orders: Array<{ id: string; userLabel: string; amountCents: number; status: string; createdAt: number; note: string }>;
      total: number; page: number; pageSize: number;
    };
    expect(listBody.total).toBe(3);
    expect(listBody.orders[0]).toMatchObject({ id: paidToday, userLabel: '13800138000', amountCents: 1234, status: 'paid', note: '备注,"引号"' });

    const filtered = await handleAccountRequest(get('/api/admin/orders?status=paid&user=13800138000&from=2023-11-15&to=2023-11-15', admin.cookie), env);
    expect(((await filtered.json()) as { total: number }).total).toBe(1);
    const future = await handleAccountRequest(get('/api/admin/orders?from=2023-11-16', admin.cookie), env);
    expect(((await future.json()) as { total: number }).total).toBe(0);
    const paged = await handleAccountRequest(get('/api/admin/orders?page=2&pageSize=2', admin.cookie), env);
    const pagedBody = await paged.json() as { orders: unknown[]; total: number; page: number; pageSize: number };
    expect(pagedBody).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(pagedBody.orders).toHaveLength(1);
    expect((await handleAccountRequest(get('/api/admin/orders?status=bogus', admin.cookie), env)).status).toBe(400);
    expect((await handleAccountRequest(get('/api/admin/orders?from=2023-13-40', admin.cookie), env)).status).toBe(400);

    const csv = await handleAccountRequest(get('/api/admin/orders/export?status=paid', admin.cookie), env);
    expect(csv.status).toBe(200);
    expect(csv.headers.get('content-type')).toContain('text/csv');
    expect(csv.headers.get('content-disposition')).toContain('attachment; filename="orders-2023-11-15.csv"');
    const csvBytes = new Uint8Array(await csv.clone().arrayBuffer());
    expect([...csvBytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM，Excel 认中文
    const csvText = await csv.text();
    expect(csvText).toContain('id,user,amount_cents,status,created_at,note');
    expect(csvText).toContain('2023-11-15 06:13:19');
    expect(csvText).not.toContain('T06:13:19');
    expect(csvText).toContain(paidToday);
    expect(csvText).toContain('"备注,""引号"""');
    expect(csvText).not.toContain(pendingToday);

    // 内容：签诗 + 页面文案，覆盖后公开接口读到，清空回退内置。
    const content = await handleAccountRequest(get('/api/admin/content?prefix=lot.1.', admin.cookie), env);
    const items = ((await content.json()) as { items: Array<{ key: string; defaultValue: string; value: string; overridden: boolean }> }).items;
    expect(items).toHaveLength(7);
    expect(items.find((item) => item.key === 'lot.1.poem')?.defaultValue).toContain('春水初生');
    const putRes = await handleAccountRequest(put('/api/admin/content', { key: 'lot.1.poem', value: '改过的签诗' }, admin.cookie), env);
    expect(putRes.status).toBe(200);
    expect(((await putRes.json()) as { item: { value: string; overridden: boolean } }).item).toMatchObject({ value: '改过的签诗', overridden: true });
    const pub = await handleAccountRequest(get('/api/content?key=lot.1.poem'), env);
    expect(await pub.json()).toMatchObject({ key: 'lot.1.poem', value: '改过的签诗', overridden: true });
    const pubAll = await handleAccountRequest(get('/api/content'), env);
    expect(((await pubAll.json()) as { content: Record<string, string> }).content).toEqual({ 'lot.1.poem': '改过的签诗' });
    expect((await handleAccountRequest(put('/api/admin/content', { key: 'nope.key', value: 'x' }, admin.cookie), env)).status).toBe(400);
    expect((await handleAccountRequest(get('/api/content?key=nope.key'), env)).status).toBe(404);
    const revert = await handleAccountRequest(put('/api/admin/content', { key: 'lot.1.poem', value: '' }, admin.cookie), env);
    expect(((await revert.json()) as { item: { overridden: boolean } }).item.overridden).toBe(false);
    const pubAfter = await handleAccountRequest(get('/api/content?key=lot.1.poem'), env);
    expect(((await pubAfter.json()) as { value: string; overridden: boolean }).overridden).toBe(false);
    await handleAccountRequest(put('/api/admin/content', { key: 'page.about.title', value: '关于我们' }, admin.cookie), env);

    // 封禁：reason 必填，封后旧会话立刻失效且不能再登录；解封恢复。
    const userLogin = await handleAccountRequest(post('/api/auth/login', {
      login: '13800138000', password: 'phone-pass-1',
    }), env);
    const userCookie = sessionOf(userLogin);
    expect(((await (await handleAccountRequest(get('/api/auth/session', userCookie), env)).json()) as { user: unknown }).user).not.toBeNull();
    expect((await handleAccountRequest(post(`/api/admin/users/${createdId}/status`, { disabled: true }, { cookie: admin.cookie }), env)).status).toBe(400);
    const banned = await handleAccountRequest(post(`/api/admin/users/${createdId}/status`, {
      disabled: true, reason: '刷单',
    }, { cookie: admin.cookie }), env);
    expect(banned.status).toBe(200);
    expect(((await (await handleAccountRequest(get('/api/auth/session', userCookie), env)).json()) as { user: unknown }).user).toBeNull();
    expect((await handleAccountRequest(post('/api/auth/login', {
      login: '13800138000', password: 'phone-pass-1',
    }), env)).status).toBe(403);
    const unbanned = await handleAccountRequest(post(`/api/admin/users/${createdId}/status`, {
      disabled: false, reason: '核实无误',
    }, { cookie: admin.cookie }), env);
    expect(unbanned.status).toBe(200);
    const relogin = await handleAccountRequest(post('/api/auth/login', {
      login: '13800138000', password: 'phone-pass-1',
    }), env);
    expect(relogin.status).toBe(200);
    const reloginCookie = sessionOf(relogin);

    // 重置密码：不带密码则生成并只在响应里回一次，旧会话失效。
    const reset = await handleAccountRequest(post(`/api/admin/users/${createdId}/password`, {}, { cookie: admin.cookie }), env);
    expect(reset.status).toBe(200);
    const resetBody = await reset.json() as { ok: boolean; generated: boolean; password: string };
    expect(resetBody.generated).toBe(true);
    expect(resetBody.password).toMatch(/^Kx-[A-Za-z0-9]{16}$/);
    expect(((await (await handleAccountRequest(get('/api/auth/session', reloginCookie), env)).json()) as { user: unknown }).user).toBeNull();
    expect((await handleAccountRequest(post('/api/auth/login', {
      login: '13800138000', password: 'phone-pass-1',
    }), env)).status).toBe(401);
    expect((await handleAccountRequest(post('/api/auth/login', {
      login: '13800138000', password: resetBody.password,
    }), env)).status).toBe(200);
    const resetSupplied = await handleAccountRequest(post(`/api/admin/users/${createdId}/password`, {
      password: 'supplied-pass-1',
    }, { cookie: admin.cookie }), env);
    const suppliedBody = await resetSupplied.json() as Record<string, unknown>;
    expect(suppliedBody).toMatchObject({ ok: true, generated: false });
    expect(suppliedBody).not.toHaveProperty('password');

    // 审计：建用户/调整/封禁/解封/重置/改内容/恢复/引导都在，detail 不含新密码。
    const auditRes = await handleAccountRequest(get('/api/admin/audit?pageSize=100', admin.cookie), env);
    expect(auditRes.status).toBe(200);
    const auditBody = await auditRes.json() as {
      entries: Array<{ action: string; target: string; detail: Record<string, unknown>; actorLabel: string }>;
      total: number;
    };
    const actions = auditBody.entries.map((entry) => entry.action);
    for (const action of ['admin.bootstrap', 'user.create', 'user.adjust', 'user.disable', 'user.enable', 'content.update', 'content.revert']) {
      expect(actions).toContain(action);
    }
    expect(actions.filter((action) => action === 'user.password_reset')).toHaveLength(2);
    expect(auditBody.entries.find((entry) => entry.action === 'user.disable')?.detail).toMatchObject({ reason: '刷单' });
    expect(JSON.stringify(auditBody)).not.toContain(resetBody.password);
    expect(JSON.stringify(auditBody)).not.toContain('supplied-pass-1');
    const auditPage2 = await handleAccountRequest(get('/api/admin/audit?page=2&pageSize=5', admin.cookie), env);
    const page2Body = await auditPage2.json() as { entries: unknown[]; total: number };
    expect(page2Body.total).toBe(auditBody.total);
    expect(page2Body.entries).toHaveLength(auditBody.total - 5);
  });

  it('stats 按上海自然日窗口算新增/活跃/收入与 30 天趋势', async () => {
    const now = 1_700_000_000_000; // 上海 2023-11-15 06:13，今日 0 点 = 2023-11-14T16:00Z
    const day = 86_400_000;
    const todayStart = Date.UTC(2023, 10, 14, 16);
    const env = deps({ now: () => now });
    const admin = await makeAdmin(env);
    const addUser = async (createdAt: number) => {
      const id = crypto.randomUUID();
      await env.store.insertUser({
        id, email: null, phone: null, username: null, passwordHash: '',
        displayName: '读者', createdAt, invitedBy: null,
      });
      return id;
    };
    await addUser(todayStart + 3600_000);
    const uD7 = await addUser(todayStart - 6 * day);
    const uD30 = await addUser(todayStart - 29 * day);
    const uOld = await addUser(todayStart - 30 * day);
    // 活跃：旧用户今日有流水、d7 用户在 d7 窗口首日有流水、d30 用户在 d30 首日签到。
    await env.store.postLedger({ id: crypto.randomUUID(), userId: uOld, delta: 1, reason: 'checkin', ref: null, createdAt: todayStart + 1000 }, null);
    await env.store.postLedger({ id: crypto.randomUUID(), userId: uD7, delta: 1, reason: 'checkin', ref: null, createdAt: todayStart - 6 * day }, null);
    await env.store.checkin(uD30, '2023-10-17');
    const paid = async (cashCents: number, createdAt: number, settle = true) => {
      const id = crypto.randomUUID();
      await env.store.insertOrder({
        id, userId: uOld, sku: 'honor-plaque', productId: 'honor-plaque', amountCents: cashCents, points: 0,
        cashCents, creditUsed: 0, couponOffCents: 0, meta: '', expiresAt: createdAt + day,
        status: 'pending', provider: null, providerRef: null, createdAt,
      });
      if (settle) await env.store.settleOrder({ orderId: id, providerRef: `ref-${id}`, ledgerId: crypto.randomUUID(), now: createdAt + 1000 });
    };
    await paid(100, todayStart + 2000);
    await paid(200, todayStart - 6 * day);
    await paid(300, todayStart - 29 * day);
    await paid(400, todayStart - 30 * day);
    await paid(999, todayStart + 3000, false);
    // 象筹来源分开：充值入账 vs 后台调整 vs 赠送签到。
    await env.store.postLedger({ id: crypto.randomUUID(), userId: uOld, delta: 5000, reason: 'topup', ref: null, createdAt: todayStart + 4000 }, null);
    await env.store.postLedger({ id: crypto.randomUUID(), userId: uOld, delta: 1000000, reason: 'adjust', ref: null, createdAt: todayStart + 5000 }, null);

    const res = await handleAccountRequest(get('/api/admin/stats', admin.cookie), env);
    expect(res.status).toBe(200);
    const stats = await res.json() as {
      totalUsers: number;
      newUsers: { today: number; d7: number; d30: number };
      activeUsers: { today: number; d7: number; d30: number };
      revenueCents: { today: number; d7: number; d30: number };
      trend30: Array<{ day: string; newUsers: number; revenueCents: number }>;
      creditsBySource: { recharge: number; adjust: number; grant: number; spent: number };
    };
    expect(stats.totalUsers).toBe(5);
    expect(stats.newUsers).toEqual({ today: 2, d7: 3, d30: 4 });
    expect(stats.activeUsers).toEqual({ today: 1, d7: 2, d30: 3 });
    expect(stats.revenueCents).toEqual({ today: 100, d7: 300, d30: 600 });
    expect(stats.trend30).toHaveLength(30);
    expect(stats.trend30[0]).toEqual({ day: '2023-10-17', newUsers: 1, revenueCents: 300 });
    expect(stats.trend30[23]).toEqual({ day: '2023-11-09', newUsers: 1, revenueCents: 200 });
    expect(stats.trend30[29]).toEqual({ day: '2023-11-15', newUsers: 2, revenueCents: 100 });
    expect(stats.creditsBySource.recharge).toBe(5000);
    expect(stats.creditsBySource.adjust).toBe(1000000);
    expect(stats.creditsBySource.grant).toBe(2);
  });
});
