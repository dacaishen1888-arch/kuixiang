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
    expect(titleForSpend(0)).toBe('路人');
    expect(titleForSpend(8)).toBe('初照');
    expect(titleForSpend(88)).toBe('司衡');
    expect(titleForSpend(200)).toBe('太极玄尊');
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
    const body = await read<{ user: { balance: number; email: string; hasPassword: boolean }; invite: string }>(created);
    // 邀请码选填：不填也能注册，且不记录 invited_by。
    expect(body.invite).toBe('none');
    expect((await env.store.findUserByEmail('ming@kuixiang.test'))?.invitedBy).toBeNull();
    expect(body.user.balance).toBe(1000);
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
      email: 'host@kuixiang.test', password: 'correct-horse', displayName: '张三丰',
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
    expect(guestBody.user.balance).toBe(1030);
    // 填了邀请码要把 invited_by 记到邀请人头上。
    const hostUser = await env.store.findUserByEmail('host@kuixiang.test');
    expect((await env.store.findUserByEmail('guest@kuixiang.test'))?.invitedBy).toBe(hostUser?.id);
    const hostSession = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session', {
      headers: { cookie: `kx_session=${hostCookie}` },
    }), env);
    expect((await read<{ user: { balance: number } }>(hostSession)).user.balance).toBe(1015);
    const bad = await handleAccountRequest(post('/api/auth/register', {
      email: 'bad@kuixiang.test', password: 'correct-horse', displayName: '王五', invite: 'NOPE9999',
    }, { ip: '203.0.113.12' }), env);
    const badBody = await read<{ invite: string; user: { balance: number } }>(bad);
    expect(badBody.invite).toBe('rejected');
    expect(badBody.user.balance).toBe(1000);
  });

  it('献案不够筹就不落字，够了才上榜并可以点赞', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'desk@kuixiang.test', password: 'correct-horse', displayName: '张三丰', invite: 'MISSING1',
    }, { ip: '203.0.113.20' }), env);
    const cookie = sessionOf(created);
    const poor = await env.store.findUserByEmail('desk@kuixiang.test');
    await env.store.postLedger({ id: 'drain-signup', userId: poor!.id, delta: -1000, reason: 'offering', ref: 'test', createdAt: 1 }, null);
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
    expect((await read<{ user: { balance: number } }>(wrote)).user.balance).toBe(22);
    const board = await handleAccountRequest(new Request('https://kuixiang.test/api/leaderboard'), env);
    const rows = (await read<{ offerings: { id: string; name: string; title: string; spend: number }[] }>(board)).offerings;
    expect(rows[0]?.name).toBe('张*丰');
    expect(rows[0]?.title).toBe('初照');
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
    expect(orderBody.user.balance).toBe(1000);
    expect(orderBody.message).toContain('待支付');
    const raw = JSON.stringify({ orderId: orderBody.order.id, providerRef: 'pay_1', points: 999999 });
    const unsigned = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': 'ab' },
      body: raw,
    }), env);
    expect(unsigned.status).toBe(501);
    expect((await env.store.balanceOf((await env.store.findUserByEmail('pay@kuixiang.test'))!.id))).toBe(1000);

    const secretEnv = { ...env, paymentSecret: 'webhook-secret' };
    const signature = await signWebhook('webhook-secret', raw);
    const paid = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': signature },
      body: raw,
    }), secretEnv);
    expect(await read<{ credited: boolean; settled: boolean }>(paid)).toEqual({ status: 'paid', credited: false, settled: true });
    const user = (await env.store.findUserByEmail('pay@kuixiang.test'))!;
    expect(await env.store.balanceOf(user.id)).toBe(1000);
    expect(await env.store.entitlement(user.id, 'tarot')).toBe(1);
    const again = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': signature },
      body: raw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(again)).credited).toBe(false);
    expect(await env.store.balanceOf(user.id)).toBe(1000);
    expect(await env.store.entitlement(user.id, 'tarot')).toBe(1);
    const pack = await handleAccountRequest(post('/api/recharge/orders', { productId: 'pack-note', provider: 'alipay' }, { cookie, ip: '203.0.113.31' }), secretEnv);
    expect(pack.status).toBe(201);
    const packBody = await read<{ order: { id: string; status: string }; checkout: { mode: string }; user: { balance: number } }>(pack);
    expect(packBody.order.status).toBe('pending');
    expect(packBody.checkout.mode).toBe('unconfigured');
    expect(packBody.user.balance).toBe(1000);
    const cashier = await handleAccountRequest(post('/api/recharge/cashier', {
      orderId: packBody.order.id, provider: 'wechat',
    }, { cookie, ip: '203.0.113.31' }), secretEnv);
    expect(cashier.status).toBe(501);
    expect(await env.store.balanceOf(user.id)).toBe(1000);
    const packRaw = JSON.stringify({ orderId: packBody.order.id, providerRef: 'pay_pack', points: 1 });
    const packSig = await signWebhook('webhook-secret', packRaw);
    const packPaid = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': packSig },
      body: packRaw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(packPaid)).credited).toBe(true);
    expect(await env.store.balanceOf(user.id)).toBe(1600);
    const packAgain = await handleAccountRequest(new Request('https://kuixiang.test/api/recharge/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kuixiang-signature': packSig },
      body: packRaw,
    }), secretEnv);
    expect((await read<{ credited: boolean }>(packAgain)).credited).toBe(false);
    expect(await env.store.balanceOf(user.id)).toBe(1600);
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
    expect(await env.store.balanceOf(user.id)).toBe(1600);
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
    const smsBody = await read<{ error: string; message: string }>(sms);
    expect(smsBody.error).toBe('sms_unconfigured');
    expect(smsBody.message).toContain('短信暂未开通');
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
    expect(body.user.balance).toBe(1000);
    const cookie = sessionOf(verified);
    const passwordLogin = await handleAccountRequest(post('/api/auth/login', {
      login: 'otp@kuixiang.test', password: 'correct-horse',
    }, { ip: '203.0.113.42' }), env);
    expect(passwordLogin.status).toBe(401);
    expect(await read<{ message: string }>(passwordLogin)).toMatchObject({ message: expect.stringContaining('没有设置密码') });
    const once = await handleAccountRequest(post('/api/checkin', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(once.status).toBe(200);
    const twice = await handleAccountRequest(post('/api/checkin', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(twice.status).toBe(409);
    const report = await handleAccountRequest(post('/api/palm/report', {}, { cookie, ip: '203.0.113.41' }), env);
    expect(await read<{ ready: boolean }>(report)).toEqual({ ready: false, message: expect.any(String) });
    const home = await handleAccountRequest(new Request('https://kuixiang.test/api/account', { headers: { cookie: `kx_session=${cookie}` } }), env);
    const coupons = (await read<{ coupons: { name: string }[] }>(home)).coupons;
    expect(coupons.filter((item) => item.name.startsWith('新户八折'))).toHaveLength(3);
  });
});

describe('短信验证码与绑号', () => {
  function smsEnv() {
    let now = 1_700_000_000_000;
    const sent: { phone: string; code: string }[] = [];
    const env = deps({
      now: () => now,
      sendSms: async (phone, code) => { sent.push({ phone, code }); return true; },
    });
    return { env, sent, advance: (ms: number) => { now += ms; } };
  }

  it('验证码 5 分钟有效，过期作废；新号验证即建号', async () => {
    const { env, sent, advance } = smsEnv();
    const asked = await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138001' }, { ip: '203.0.113.80' }), env);
    expect(asked.status).toBe(200);
    expect(await read<{ expiresInSeconds: number }>(asked)).toMatchObject({ sent: true, expiresInSeconds: 300 });
    advance(5 * 60 * 1000 + 1000);
    const late = await handleAccountRequest(post('/api/auth/sms/verify', { phone: '13800138001', code: sent[0]?.code }, { ip: '203.0.113.80' }), env);
    expect(late.status).toBe(401);
    const again = await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138001' }, { ip: '203.0.113.81' }), env);
    expect(again.status).toBe(200);
    advance(4 * 60 * 1000 + 59 * 1000);
    const verified = await handleAccountRequest(post('/api/auth/sms/verify', { phone: '13800138001', code: sent[1]?.code, displayName: '阿青' }, { ip: '203.0.113.81' }), env);
    expect(verified.status).toBe(200);
    const body = await read<{ user: { phone: string; balance: number }; created: boolean }>(verified);
    expect(body.created).toBe(true);
    expect(body.user.phone).toBe('13800138001');
    expect(body.user.balance).toBe(1000);
  });

  it('同号 60 秒一条、每天最多 10 条，同 IP 15 分钟最多 5 条', async () => {
    const { env, advance } = smsEnv();
    const phone = '13800138002';
    expect((await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.90' }), env)).status).toBe(200);
    // 换 IP 也绕不过同号 60 秒。
    const tooSoon = await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.91' }), env);
    expect(tooSoon.status).toBe(429);
    expect((await read<{ message: string }>(tooSoon)).message).toContain('60 秒');
    advance(61 * 1000);
    expect((await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.91' }), env)).status).toBe(200);
    // 已经发了 2 条，再发 8 条凑满每天 10 条（每次隔 61 秒、换 IP 避开 IP 限频）。
    for (let i = 0; i < 8; i++) {
      advance(61 * 1000);
      const res = await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: `203.0.114.${i}` }), env);
      expect(res.status).toBe(200);
    }
    advance(61 * 1000);
    const eleventh = await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.114.99' }), env);
    expect(eleventh.status).toBe(429);
    expect((await read<{ message: string }>(eleventh)).message).toContain('今天');
    // 跨到上海次日又能发。
    advance(18 * 60 * 60 * 1000);
    expect((await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.114.99' }), env)).status).toBe(200);

    const ipEnv = smsEnv();
    for (let i = 0; i < 5; i++) {
      const res = await handleAccountRequest(post('/api/auth/sms/request', { phone: `1380013810${i}` }, { ip: '203.0.113.95' }), ipEnv.env);
      expect(res.status).toBe(200);
    }
    const sixth = await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138109' }, { ip: '203.0.113.95' }), ipEnv.env);
    expect(sixth.status).toBe(429);
  });

  it('已有账号绑号：需登录、验码、冲突 409，绑上后能用手机号密码登录', async () => {
    const { env, sent, advance } = smsEnv();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'bind@kuixiang.test', password: 'correct-horse', displayName: '小满',
    }, { ip: '203.0.113.100' }), env);
    const cookie = sessionOf(created);
    const phone = '13800138003';
    const guest = await handleAccountRequest(post('/api/auth/phone/bind', { phone, code: '123456' }, { ip: '203.0.113.100' }), env);
    expect(guest.status).toBe(401);
    await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.100' }), env);
    const wrong = await handleAccountRequest(post('/api/auth/phone/bind', { phone, code: '000000' === sent[0]?.code ? '111111' : '000000' }, { cookie, ip: '203.0.113.100' }), env);
    expect(wrong.status).toBe(401);
    advance(61 * 1000);
    await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.100' }), env);
    const bound = await handleAccountRequest(post('/api/auth/phone/bind', { phone, code: sent[1]?.code }, { cookie, ip: '203.0.113.100' }), env);
    expect(bound.status).toBe(200);
    expect((await read<{ user: { phone: string } }>(bound)).user.phone).toBe(phone);
    const byPhone = await handleAccountRequest(post('/api/auth/login', { login: phone, password: 'correct-horse' }, { ip: '203.0.113.101' }), env);
    expect(byPhone.status).toBe(200);

    // 别人再绑同一个号：验码通过也回 409，且不抢号。
    const other = await handleAccountRequest(post('/api/auth/register', {
      email: 'other@kuixiang.test', password: 'correct-horse', displayName: '大暑',
    }, { ip: '203.0.113.102' }), env);
    const otherCookie = sessionOf(other);
    advance(61 * 1000);
    await handleAccountRequest(post('/api/auth/sms/request', { phone }, { ip: '203.0.113.102' }), env);
    const conflict = await handleAccountRequest(post('/api/auth/phone/bind', { phone, code: sent[2]?.code }, { cookie: otherCookie, ip: '203.0.113.102' }), env);
    expect(conflict.status).toBe(409);
    expect((await env.store.findUserByEmail('other@kuixiang.test'))?.phone).toBeNull();
    expect((await env.store.findUserByPhone(phone))?.email).toBe('bind@kuixiang.test');
  });

  it('被封禁用户密码、短信、邮箱验证码登录都被拒绝', async () => {
    const { env, sent, advance } = smsEnv();
    const mailCodes: string[] = [];
    const withMail = { ...env, sendMail: async (_email: string, code: string) => { mailCodes.push(code); return true; } };
    const bannedCreated = await handleAccountRequest(post('/api/auth/register', {
      email: 'banned@kuixiang.test', password: 'correct-horse', displayName: '寒露',
    }, { ip: '203.0.113.110' }), withMail);
    const bannedCookie = sessionOf(bannedCreated);
    await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138004' }, { ip: '203.0.113.110' }), withMail);
    await handleAccountRequest(post('/api/auth/phone/bind', { phone: '13800138004', code: sent[0]?.code }, { cookie: bannedCookie, ip: '203.0.113.110' }), withMail);
    const user = await env.store.findUserByPhone('13800138004');
    await env.store.updateUser(user!.id, { disabled: true });

    const byPassword = await handleAccountRequest(post('/api/auth/login', { login: '13800138004', password: 'correct-horse' }, { ip: '203.0.113.111' }), withMail);
    expect(byPassword.status).toBe(403);
    expect(byPassword.headers.get('set-cookie')).toBeNull();

    advance(61 * 1000);
    await handleAccountRequest(post('/api/auth/sms/request', { phone: '13800138004' }, { ip: '203.0.113.112' }), withMail);
    const bySms = await handleAccountRequest(post('/api/auth/sms/verify', { phone: '13800138004', code: sent[1]?.code }, { ip: '203.0.113.112' }), withMail);
    expect(bySms.status).toBe(403);
    expect(bySms.headers.get('set-cookie')).toBeNull();

    advance(1000);
    await handleAccountRequest(post('/api/auth/otp/request', { email: 'banned@kuixiang.test' }, { ip: '203.0.113.113' }), withMail);
    const byMail = await handleAccountRequest(post('/api/auth/otp/verify', { email: 'banned@kuixiang.test', code: mailCodes[0] }, { ip: '203.0.113.113' }), withMail);
    expect(byMail.status).toBe(403);
    expect(byMail.headers.get('set-cookie')).toBeNull();
  });
});

describe('祈福灯上神龛', () => {
  async function boardRows(env: AccountDeps) {
    const board = await handleAccountRequest(new Request('https://kuixiang.test/api/leaderboard'), env);
    return (await read<{ offerings: { id: string; name: string; offeringTitle: string; body: string; spend: number }[] }>(board)).offerings;
  }

  it('象筹付清自动写案上榜，不够筹不扣不上榜，待支付不上榜', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'lamp@kuixiang.test', password: 'correct-horse', displayName: '张三丰',
    }, { ip: '203.0.113.40' }), env);
    const cookie = sessionOf(created);
    const user = (await env.store.findUserByEmail('lamp@kuixiang.test'))!;
    // 注册送 1000，不够一月灯 4800 象筹。
    const poor = await handleAccountRequest(post('/api/recharge/orders', {
      productId: 'lamp-month', meta: '张三为父母母亲祈平安 · 身体安康', payWithCredits: true,
    }, { cookie, ip: '203.0.113.40' }), env);
    expect(poor.status).toBe(402);
    expect(await env.store.balanceOf(user.id)).toBe(1000);
    expect(await boardRows(env)).toEqual([]);

    // 待支付灯单不上榜。
    const pending = await handleAccountRequest(post('/api/recharge/orders', {
      productId: 'lamp-month', meta: '张三为父母母亲祈平安 · 身体安康',
    }, { cookie, ip: '203.0.113.40' }), env);
    expect(pending.status).toBe(201);
    const pendingBody = await read<{ order: { id: string; status: string } }>(pending);
    expect(pendingBody.order.status).toBe('pending');
    expect(await boardRows(env)).toEqual([]);

    // 补足象筹后把待支付灯单付清，上神龛。
    await env.store.postLedger({ id: 'top-lamp', userId: user.id, delta: 100000, reason: 'adjust', ref: 'test', createdAt: 2 }, null);
    const paidPending = await handleAccountRequest(
      post(`/api/recharge/orders/${pendingBody.order.id}/pay-credits`, {}, { cookie, ip: '203.0.113.40' }), env,
    );
    expect(paidPending.status).toBe(200);
    expect((await env.store.findOrder(pendingBody.order.id))?.status).toBe('paid');
    expect(await env.store.balanceOf(user.id)).toBe(1000 + 100000 - 4800);
    let rows = await boardRows(env);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: pendingBody.order.id, name: '张*丰', offeringTitle: '祈福灯·一月', spend: 4800 });
    expect(rows[0]?.body).toContain('祈平安');
    // 重复补付被拒，不重复扣筹、不重复上榜。
    const again = await handleAccountRequest(
      post(`/api/recharge/orders/${pendingBody.order.id}/pay-credits`, {}, { cookie, ip: '203.0.113.40' }), env,
    );
    expect(again.status).toBe(409);
    expect(await env.store.balanceOf(user.id)).toBe(1000 + 100000 - 4800);
    expect(await boardRows(env)).toHaveLength(1);

    // 新灯直接用象筹付清，匿名不露账号名。
    const fresh = await handleAccountRequest(post('/api/recharge/orders', {
      productId: 'lamp-hundred', meta: '匿名为大家人祈长寿 · 安康', payWithCredits: true,
    }, { cookie, ip: '203.0.113.40' }), env);
    expect(fresh.status).toBe(201);
    const freshBody = await read<{ order: { id: string; status: string }; user: { balance: number } }>(fresh);
    expect(freshBody.order.status).toBe('paid');
    expect(freshBody.user.balance).toBe(1000 + 100000 - 4800 - 12800);
    rows = await boardRows(env);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ offeringTitle: '祈福灯·百日', spend: 12800, name: '匿名' });
    expect(await env.store.entitlement(user.id, 'lamp')).toBe(2);
  });

  it('历史已付灯单读榜时自动补上榜', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'old-lamp@kuixiang.test', password: 'correct-horse', displayName: '李四',
    }, { ip: '203.0.113.41' }), env);
    expect(created.status).toBe(201);
    const user = (await env.store.findUserByEmail('old-lamp@kuixiang.test'))!;
    const orderId = crypto.randomUUID();
    await env.store.insertOrder({
      id: orderId, userId: user.id, sku: 'lamp-year', productId: 'lamp-year',
      amountCents: 29800, points: 0, cashCents: 11920, creditUsed: 17880, couponOffCents: 0,
      meta: '李四为自己本人祈事业 · 所做有成', expiresAt: env.now() + 1800000,
      status: 'pending', provider: null, providerRef: null, createdAt: env.now(),
    });
    expect(await boardRows(env)).toEqual([]);
    expect(await env.store.settleOrder({ orderId, providerRef: 'pay_old', ledgerId: crypto.randomUUID(), now: env.now() })).toBe('settled');
    const rows = await boardRows(env);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: orderId, offeringTitle: '祈福灯·一年', spend: 29800 });
    expect(await boardRows(env)).toHaveLength(1);
  });
  it('¥698 终身灯待支付可用调整后的象筹余额付清，后台订单显示象筹支付', async () => {
    const env = deps();
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'life-lamp@kuixiang.test', password: 'correct-horse', displayName: 'flygo',
    }, { ip: '203.0.113.42' }), env);
    const cookie = sessionOf(created);
    const user = (await env.store.findUserByEmail('life-lamp@kuixiang.test'))!;
    await env.store.updateUser(user.id, { role: 'admin' });
    const pending = await handleAccountRequest(post('/api/recharge/orders', {
      productId: 'lamp-life', meta: 'flygo为自己本人祈平安 · 长明',
    }, { cookie, ip: '203.0.113.42' }), env);
    const pendingBody = await read<{ order: { id: string; status: string; cashCents: number } }>(pending);
    expect(pendingBody.order).toMatchObject({ status: 'pending', cashCents: 69800 });
    expect(await boardRows(env)).toEqual([]);
    // 后台调整余额入账后付清：69800 象筹 = ¥698。
    await env.store.postLedger({ id: 'admin-adjust-life', userId: user.id, delta: 1000000, reason: 'adjust', ref: 'test', createdAt: 2 }, null);
    const paid = await handleAccountRequest(
      post(`/api/recharge/orders/${pendingBody.order.id}/pay-credits`, {}, { cookie, ip: '203.0.113.42' }), env,
    );
    expect(paid.status).toBe(200);
    expect(await env.store.balanceOf(user.id)).toBe(1000 + 1000000 - 69800);
    const rows = await boardRows(env);
    expect(rows[0]).toMatchObject({ offeringTitle: '祈福灯·终身', spend: 69800 });
    const adminOrders = await handleAccountRequest(new Request('https://kuixiang.test/api/admin/orders?status=paid', {
      headers: { cookie: `kx_session=${cookie}` },
    }), env);
    const orders = (await read<{ orders: Array<Record<string, unknown>> }>(adminOrders)).orders;
    expect(orders[0]).toMatchObject({
      id: pendingBody.order.id, status: 'paid', totalCents: 69800,
      cashCents: 0, creditUsed: 69800, provider: 'credits', paymentMethod: '象筹支付',
    });
    // 现金收入与象筹消耗分开：象筹付清不计现金收入。
    const statsRes = await handleAccountRequest(new Request('https://kuixiang.test/api/admin/stats', {
      headers: { cookie: `kx_session=${cookie}` },
    }), env);
    const stats = await read<{ revenueCents: { today: number }; creditsSpent: { today: number } }>(statsRes);
    expect(stats.revenueCents.today).toBe(0);
    expect(stats.creditsSpent.today).toBe(69800);
    const ledgerRes = await handleAccountRequest(new Request('https://kuixiang.test/api/ledger', {
      headers: { cookie: `kx_session=${cookie}` },
    }), env);
    const entries = (await read<{ entries: Array<{ delta: number; label: string; paymentMethod: string }> }>(ledgerRes)).entries;
    expect(entries[0]).toMatchObject({ delta: -69800, label: '象筹支付', paymentMethod: 'credits' });
  });

});

describe('注册手机号与短信开关', () => {
  it('密码注册不接受未验证手机号，会话带上短信是否开通', async () => {
    const env = deps();
    const refused = await handleAccountRequest(post('/api/auth/register', {
      email: 'mail@kuixiang.test', phone: '13900139000', password: 'correct-horse', displayName: '阿宁',
    }), env);
    expect(refused.status).toBe(400);
    expect((await read<{ message: string }>(refused)).message).toContain('短信验证');
    const created = await handleAccountRequest(post('/api/auth/register', {
      email: 'mail@kuixiang.test', password: 'correct-horse', displayName: '阿宁',
    }, { ip: '203.0.113.120' }), env);
    expect(created.status).toBe(201);
    expect((await env.store.findUserByEmail('mail@kuixiang.test'))?.phone).toBeNull();
    const session = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session'), env);
    expect(await read<{ smsEnabled: boolean }>(session)).toMatchObject({ smsEnabled: false });
    const withSms = deps({ sendSms: async () => true });
    const enabled = await handleAccountRequest(new Request('https://kuixiang.test/api/auth/session'), withSms);
    expect(await read<{ smsEnabled: boolean }>(enabled)).toMatchObject({ smsEnabled: true });
  });

  it('短信验证码在有效期内可以错几次，抢注的未验证号不能挡住机主', async () => {
    let now = 1_700_000_000_000;
    const sent: string[] = [];
    const env = deps({
      now: () => now,
      sendSms: async (_phone, code) => { sent.push(code); return true; },
    });
    await env.store.insertUser({
      id: 'squatter', email: 'squat@kuixiang.test', phone: '13900139001', passwordHash: 'pbkdf2$1$00$11',
      displayName: '抢注', createdAt: now, invitedBy: null, phoneVerified: false,
    });
    expect((await handleAccountRequest(post('/api/auth/sms/request', { phone: '13900139001' }, { ip: '203.0.113.130' }), env)).status).toBe(200);
    const wrong = sent[0] === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) {
      const bad = await handleAccountRequest(post('/api/auth/sms/verify', { phone: '13900139001', code: wrong }, { ip: '203.0.113.130' }), env);
      expect(bad.status).toBe(401);
    }
    const verified = await handleAccountRequest(post('/api/auth/sms/verify', {
      phone: '13900139001', code: sent[0], displayName: '机主',
    }, { ip: '203.0.113.130' }), env);
    expect(verified.status).toBe(200);
    const body = await read<{ user: { phone: string; email: string | null }; created: boolean }>(verified);
    expect(body.created).toBe(true);
    expect(body.user.phone).toBe('13900139001');
    expect(body.user.email).toBeNull();
    expect((await env.store.findUserByEmail('squat@kuixiang.test'))?.phone).toBeNull();
  });
});
