import { describe, expect, it } from 'vitest';
import { handleAccountRequest, signWebhook } from './account-api.ts';
import { canSettlePayment, maskName, titleForSpend } from './account-model.ts';
import { quoteOrder, spendShareCredits } from './account-model.ts';
import { OFFERING_DEBIT_SQL, ORDER_MARK_PAID_SQL } from './account-sql.ts';
import { createMemoryStore } from './account-store.ts';
import type { AccountDeps } from './account-api.ts';

function deps(extra?: Partial<AccountDeps>): AccountDeps {
  return {
    store: createMemoryStore(),
    pepper: 'test-pepper',
    now: () => 1_700_000_000_000,
    iterations: 1_000,
    ...extra,
  };
}

function post(path: string, body: unknown, init?: { cookie?: string; origin?: string; ip?: string }) {
  const headers = new Headers({ 'content-type': 'application/json', 'cf-connecting-ip': init?.ip ?? '203.0.113.8' });
  if (init?.cookie) headers.set('cookie', `kx_session=${init.cookie}`);
  if (init?.origin) headers.set('origin', init.origin);
  return new Request(`https://kuixiang.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

async function read<T>(response: Response): Promise<T> {
  return await response.json() as T;
}

function sessionOf(response: Response): string {
  const cookie = response.headers.get('set-cookie') ?? '';
  const match = /kx_session=([^;]+)/.exec(cookie);
  if (!match?.[1]) throw new Error('missing session');
  return match[1];
}

describe('象筹规则', () => {
  it('打码、称号和支付闸门不接受页面自说自话', () => {
    expect(maskName('张三丰')).toBe('张*丰');
    expect(maskName('李四')).toBe('李*');
    expect(maskName('A')).toBe('A*');
    expect(titleForSpend(0)).toBe('过客');
    expect(titleForSpend(8)).toBe('留字');
    expect(titleForSpend(88)).toBe('持筹');
    expect(titleForSpend(200)).toBe('夜案');
    expect(canSettlePayment({ secretConfigured: false, proof: { orderId: 'o', providerRef: 'p' }, orderStatus: 'pending' })).toBe(false);
    expect(canSettlePayment({ secretConfigured: true, proof: null, orderStatus: 'pending' })).toBe(false);
    expect(canSettlePayment({ secretConfigured: true, proof: { orderId: 'o', providerRef: ' ' }, orderStatus: 'pending' })).toBe(false);
    expect(canSettlePayment({ secretConfigured: true, proof: { orderId: 'o', providerRef: 'p' }, orderStatus: 'paid' })).toBe(false);
    expect(canSettlePayment({ secretConfigured: true, proof: { orderId: 'o', providerRef: 'p' }, orderStatus: 'pending' })).toBe(true);
    expect(quoteOrder({ amountCents: 1000, credits: 10000, useCredits: true, couponOffCents: 0 })).toEqual({ cashCents: 400, creditUsed: 600, couponOffCents: 0 });
    expect(quoteOrder({ amountCents: 1000, credits: 10000, useCredits: true, couponOffCents: 200 })).toEqual({ cashCents: 800, creditUsed: 0, couponOffCents: 200 });
    expect(spendShareCredits(1200)).toBe(120);
    expect(spendShareCredits(0)).toBe(0);
    expect(OFFERING_DEBIT_SQL).toContain('SUM(delta)');
    expect(ORDER_MARK_PAID_SQL).toContain("status = 'pending'");
  });

  it('自邀、用尽和重复兑现都不入账', async () => {
    const store = createMemoryStore();
    await store.insertUser({
      id: 'user-a', email: 'a@kuixiang.test', phone: null, passwordHash: 'x', displayName: '甲', createdAt: 1, invitedBy: null,
    });
    await store.insertInvite({ code: 'ABCD2345', inviterId: 'user-a', usesLeft: 1, createdAt: 1 }, 3);
    const base = {
      code: 'ABCD2345', inviterDelta: 15, inviteeDelta: 30, now: 2,
      inviterLedgerId: 'l1', inviteeLedgerId: 'l2',
    };
    expect(await store.grantInvite({ ...base, userId: 'user-a' })).toBe('rejected');
    expect(await store.balanceOf('user-a')).toBe(0);
    expect(await store.grantInvite({ ...base, userId: 'user-b', inviteeLedgerId: 'l3' })).toBe('ok');
    expect(await store.grantInvite({ ...base, userId: 'user-c', inviteeLedgerId: 'l4', inviterLedgerId: 'l5' })).toBe('rejected');
    expect(await store.balanceOf('user-a')).toBe(15);
    expect(await store.balanceOf('user-b')).toBe(30);
    expect(await store.grantInvite({ ...base, userId: 'user-b', code: 'OTHER234', inviteeLedgerId: 'l6' })).toBe('rejected');
  });
});

describe('账户接口', () => {
  it('注册登录后余额仍是零，排盘资料不在这个接口里', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'ming@kuixiang.test', password: 'correct-horse', displayName: '明远',
    }), env);
    expect(created.status).toBe(201);
    const cookie = sessionOf(created);
    const body = await read<{ user: { balance: number; email: string; hasPassword: boolean } }>(created);
    expect(body.user.balance).toBe(20);
    expect(body.user.hasPassword).toBe(true);
    expect(body.user.email).toBe('ming@kuixiang.test');
    const session = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session', {
      headers: { cookie: `kx_session=${cookie}` },
    }), env);
    expect((await read<{ user: { displayName: string } }>(session)).user.displayName).toBe('明远');
    const denied = await handleAccountRequest(post('/api/auth/login', {
      login: 'ming@kuixiang.test', password: 'wrong-password',
    }), env);
    expect(denied.status).toBe(401);
    const again = await handleAccountRequest(post('/api/auth/login', {
      login: 'ming@kuixiang.test', password: 'correct-horse',
    }, { ip: '203.0.113.9' }), env);
    expect(again.status).toBe(200);
  });

  it('引介码给新账户和邀请人各记一笔，不能自己刷', async () => {
    const env = deps();
    const host = await handleAccountRequest(post('/api/auth/register', {
      phone: '13800138000', password: 'correct-horse', displayName: '张三丰',
    }, { ip: '203.0.113.10' }), env);
    const hostCookie = sessionOf(host);
    const invite = await handleAccountRequest(post('/api/invites', {}, { cookie: hostCookie, ip: '203.0.113.10' }), env);
    expect(invite.status).toBe(201);
    const code = (await read<{ code: string }>(invite)).code;
    const guest = await handleAccountRequest(post('/api/auth/register', {
      email: 'guest@kuixiang.test', password: 'correct-horse', displayName: '李四', invite: code,
    }, { ip: '203.0.113.11' }), env);
    expect(guest.status).toBe(201);
    const guestBody = await read<{ user: { balance: number }; invite: string }>(guest);
    expect(guestBody.invite).toBe('ok');
    expect(guestBody.user.balance).toBe(50);
    const hostSession = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session', {
      headers: { cookie: `kx_session=${hostCookie}` },
    }), env);
    expect((await read<{ user: { balance: number } }>(hostSession)).user.balance).toBe(35);
    const bad = await handleAccountRequest(post('/api/auth/register', {
      email: 'bad@kuixiang.test', password: 'correct-horse', displayName: '王五', invite: 'NOPE9999',
    }, { ip: '203.0.113.12' }), env);
    const badBody = await read<{ invite: string; user: { balance: number } }>(bad);
    expect(badBody.invite).toBe('rejected');
    expect(badBody.user.balance).toBe(20);
  });

  it('献案不够筹就不落字，够了才上榜并可以点赞', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'desk@kuixiang.test', password: 'correct-horse', displayName: '张三丰', invite: 'MISSING1',
    }, { ip: '203.0.113.20' }), env);
    const cookie = sessionOf(created);
    const blocked = await handleAccountRequest(post('/api/offerings', {
      title: '一路平安', body: '出门先看黄历，不另求符。', spend: 36,
    }, { cookie, ip: '203.0.113.20' }), env);
    expect(blocked.status).toBe(402);
    const store = env.store;
    const user = await store.findUserByEmail('desk@kuixiang.test');
    expect(user).toBeTruthy();
    await store.insertInvite({ code: 'GIFT2345', inviterId: 'other-person', usesLeft: 1, createdAt: 1 }, 3);
    expect(await store.grantInvite({
      code: 'GIFT2345',
      userId: user!.id,
      inviterDelta: 15,
      inviteeDelta: 30,
      now: 3,
      inviterLedgerId: 'in-a',
      inviteeLedgerId: 'in-b',
    })).toBe('ok');
    const wrote = await handleAccountRequest(post('/api/offerings', {
      title: '一路平安', body: '出门先看黄历，不另求符。', spend: 8,
    }, { cookie, ip: '203.0.113.20' }), env);
    expect(wrote.status).toBe(201);
    expect((await read<{ user: { balance: number } }>(wrote)).user.balance).toBe(42);
    const board = await handleAccountRequest(new Request('https://kuixiang.test/api/leaderboard'), env);
    const rows = (await read<{ offerings: { id: string; name: string; title: string; spend: number }[] }>(board)).offerings;
    expect(rows[0]?.name).toBe('张*丰');
    expect(rows[0]?.title).toBe('留字');
    expect(rows[0]?.spend).toBe(8);
    const liked = await handleAccountRequest(post(`/api/offerings/${rows[0]?.id}/like`, {}, { cookie, ip: '203.0.113.21' }), env);
    expect(await read<{ likes: number; liked: boolean }>(liked)).toEqual({ likes: 1, liked: true });
    const guest = await handleAccountRequest(post(`/api/offerings/${rows[0]?.id}/like`, {}, { ip: '203.0.113.22' }), env);
    expect(guest.status).toBe(401);
  });

  it('充值只记待支付，验签通过才入账，而且只入账一次', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'pay@kuixiang.test', password: 'correct-horse', displayName: '何七',
    }, { ip: '203.0.113.30' }), env);
    const cookie = sessionOf(created);
    const orderRes = await handleAccountRequest(post('/api/recharge/orders', { productId: 'tarot-key' }, { cookie, ip: '203.0.113.30' }), env);
    expect(orderRes.status).toBe(201);
    const orderBody = await read<{ order: { id: string; status: string }; checkout: { mode: string }; user: { balance: number }; message: string }>(orderRes);
    expect(orderBody.order.status).toBe('pending');
    expect(orderBody.checkout.mode).toBe('unconfigured');
    expect(orderBody.user.balance).toBe(20);
    expect(orderBody.message).toContain('待支付');
    const raw = JSON.stringify({ orderId: orderBody.order.id, providerRef: 'pay_1', points: 999999 });
    const unsigned = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': 'ab' },
      body: raw,
    }), env);
    expect(unsigned.status).toBe(501);
    expect((await env.store.balanceOf((await env.store.findUserByEmail('pay@kuixiang.test'))!.id))).toBe(20);

    const secretEnv = { ...env, paymentSecret: 'webhook-secret' };
    const signature = await signWebhook('webhook-secret', raw);
    const paid = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': signature },
      body: raw,
    }), secretEnv);
    expect(await read<{ credited: boolean; settled: boolean }>(paid)).toEqual({ status: 'paid', credited: false, settled: true });
    const user = (await env.store.findUserByEmail('pay@kuixiang.test'))!;
    expect(await env.store.balanceOf(user.id)).toBe(20);
    expect(await env.store.entitlement(user.id, 'tarot')).toBe(1);
    const again = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': signature },
      body: raw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(again)).credited).toBe(false);
    expect(await env.store.balanceOf(user.id)).toBe(20);
    expect(await env.store.entitlement(user.id, 'tarot')).toBe(1);
    const pack = await handleAccountRequest(post('/api/recharge/orders', { productId: 'pack-note', provider: 'alipay' }, { cookie, ip: '203.0.113.31' }), secretEnv);
    expect(pack.status).toBe(201);
    const packBody = await read<{ order: { id: string; status: string }; checkout: { mode: string }; user: { balance: number } }>(pack);
    expect(packBody.order.status).toBe('pending');
    expect(packBody.checkout.mode).toBe('unconfigured');
    expect(packBody.user.balance).toBe(20);
    const cashier = await handleAccountRequest(post('/api/recharge/cashier', {
      orderId: packBody.order.id, provider: 'wechat',
    }, { cookie, ip: '203.0.113.31' }), secretEnv);
    expect(cashier.status).toBe(501);
    expect(await env.store.balanceOf(user.id)).toBe(20);
    const packRaw = JSON.stringify({ orderId: packBody.order.id, providerRef: 'pay_pack', points: 1 });
    const packSig = await signWebhook('webhook-secret', packRaw);
    const packPaid = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': packSig },
      body: packRaw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(packPaid)).credited).toBe(true);
    expect(await env.store.balanceOf(user.id)).toBe(620);
    const packAgain = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': packSig },
      body: packRaw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(packAgain)).credited).toBe(false);
    expect(await env.store.balanceOf(user.id)).toBe(620);
    const lateOrder = await handleAccountRequest(post('/api/recharge/orders', { productId: 'pack-letter' }, { cookie, ip: '203.0.113.32' }), secretEnv);
    const lateBody = await read<{ order: { id: string } }>(lateOrder);
    await env.store.expireOrders(env.now() + 31 * 60 * 1000);
    expect((await env.store.findOrder(lateBody.order.id))?.status).toBe('expired');
    const lateRaw = JSON.stringify({ orderId: lateBody.order.id, providerRef: 'late' });
    const lateSig = await signWebhook('webhook-secret', lateRaw);
    const latePaid = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': lateSig },
      body: lateRaw,
    }), secretEnv);
    expect((await read<{ settled: boolean }>(latePaid)).settled).toBe(false);
    expect(await env.store.balanceOf(user.id)).toBe(620);
  });

  it('跨站、错误格式和未知路径都被拒绝', async () => {
    const env = deps();
    const cross = await handleAccountRequest(post('/api/auth/login', { login: 'a@b.c', password: 'correct-horse' }, {
      origin: 'https://evil.example',
    }), env);
    expect(cross.status).toBe(403);
    const text = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'nope',
    }), env);
    expect(text.status).toBe(415);
    const missing = await handleAccountRequest(new Request('https://kuixiang.test/api/nope'), env);
    expect(missing.status).toBe(404);
    const down = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session'), deps({ pepper: '' }));
    expect(down.status).toBe(503);
    const sms = await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138000' }, { ip: '203.0.113.70' }), env);
    expect(sms.status).toBe(501);
    const smsBody = await read<{ message: string }>(sms);
    expect(smsBody.message).toContain('没有登录');
    expect(smsBody.message).not.toMatch(/\d{6}/);
  });

  it('验证码账户没有密码，签到一天一次，报告接口不编造结果', async () => {
    const sent: string[] = [];
    const env = deps({ sendMail: async (_email, code) => { sent.push(code); return true; } });
    const blocked = await handleAccountRequest(post('/api/auth/otp/request', { email: 'otp@kuixiang.test' }, { ip: '203.0.113.40' }), deps());
    expect(blocked.status).toBe(501);
    const asked = await handleAccountRequest(post('/api/auth/otp/request', { email: 'otp@kuixiang.test' }, { ip: '203.0.113.41' }), env);
    expect(asked.status).toBe(200);
    const verified = await handleAccountRequest(post('/api/auth/otp/verify', {
      email: 'otp@kuixiang.test', code: sent[0], displayName: '阿宁',
    }, { ip: '203.0.113.41' }), env);
    const body = await read<{ user: { hasPassword: boolean; balance: number } }>(verified);
    expect(body.user.hasPassword).toBe(false);
    expect(body.user.balance).toBe(20);
    const cookie = sessionOf(verified);
    const passwordLogin = await handleAccountRequest(post('/api/auth/login', {
      login: 'otp@kuixiang.test', password: 'correct-horse',
    }, { ip: '203.0.113.42' }), env);
    expect(passwordLogin.status).toBe(401);
    expect(await read<{ message: string }>(passwordLogin)).toMatchObject({ message: expect.stringContaining('没有设置密码') });
    const before = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session', { headers: { cookie: `kx_session=${cookie}` } }), env);
    expect((await read<{ checkedInToday: boolean }>(before)).checkedInToday).toBe(false);
    const once = await handleAccountRequest(post('/api/checkin', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(once.status).toBe(200);
    const twice = await handleAccountRequest(post('/api/checkin', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(twice.status).toBe(409);
    const after = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session', { headers: { cookie: `kx_session=${cookie}` } }), env);
    const afterBody = await read<{ checkedInToday: boolean; user: { balance: number } }>(after);
    expect(afterBody.checkedInToday).toBe(true);
    expect(afterBody.user.balance).toBe(30);
    const report = await handleAccountRequest(post('/api/palm/report', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(await read<{ ready: boolean }>(report)).toEqual({ ready: false, message: expect.any(String) });
    const home = await handleAccountRequest(new Request('https://kuixiang.test/api/account', { headers: { cookie: `kx_session=${cookie}` } }), env);
    const coupons = (await read<{ coupons: { name: string }[] }>(home)).coupons;
    expect(coupons.filter((item) => item.name === '新户券')).toHaveLength(1);
  });
});
