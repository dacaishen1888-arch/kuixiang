import {
  CHECKIN_CREDITS,
  CREDIT_PACKS,
  INVITE_INVITEE,
  INVITE_INVITER,
  INVITE_USES,
  MAX_INVITES_PER_USER,
  ORDER_TTL_MS,
  PRODUCTS,
  REDEEM_CODES,
  SIGNUP_GIFT,
  WELCOME_COUPON_COUNT,
  WELCOME_COUPON_NAME,
  WELCOME_COUPON_OFF,
  WELCOME_COUPON_TTL_MS,
  canSettlePayment,
  cleanPassword,
  cleanText,
  isOfferingSpend,
  maskName,
  normalizeEmail,
  normalizePhone,
  isCreditPack,
  productById,
  quoteOrder,
  shanghaiDate,
  titleForSpend,
} from './account-model.ts';
import type { AccountStore, OrderRow, UserRow } from './account-store.ts';
import { CASHIER_UNAVAILABLE, readProviderNotice, restoreOrderId, unconfiguredCheckout, type PayProvider, type PaymentCheckout, type PaymentEnv } from './payments.ts';
import { VISION_OFF, type VisionRequest, type VisionResult } from './channels.ts';
import { LOTS } from './lots.ts';
import siteContent from '../content/site.json';

const COOKIE = 'kx_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
/** 短信验证码 5 分钟有效；同号 60 秒一条、每天（上海日期）最多 10 条；同 IP 15 分钟最多 5 条。 */
const SMS_CODE_TTL_MS = 5 * 60 * 1000;
const SMS_PHONE_GAP_MS = 60 * 1000;
const SMS_PHONE_DAILY_MAX = 10;
const SMS_IP_MAX = 5;
const OTP_MAX_ATTEMPTS = 5;
const MAX_ITERATIONS = 200_000;

export type PublicUser = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  balance: number;
  offeringSpend: number;
  title: string;
  hasPassword: boolean;
  boardName: 'mask' | 'nick';
  role: 'user' | 'admin';
};

export type PaymentProof = { orderId: string; providerRef: string };

export type { PaymentCheckout } from './payments.ts';

export type AccountDeps = {
  store: AccountStore;
  pepper: string;
  paymentSecret?: string;
  paymentEnv?: PaymentEnv;
  now: () => number;
  iterations: number;
  checkout?: PaymentCheckout;
  /** 未提供时，验证码接口直接拒绝，不会假装已经发出邮件。 */
  sendMail?: (email: string, code: string) => Promise<boolean>;
  /** 未提供时，短信接口返回 sms_unconfigured（短信暂未开通），不登录，也不在页面上显示验证码。 */
  sendSms?: (phone: string, code: string) => Promise<boolean>;
  readVision?: (input: VisionRequest) => Promise<VisionResult>;
  /** 只从环境变量读取。未设置时，引导接口拒绝创建第一位管理员。 */
  bootstrapToken?: string;
};

type JsonRecord = Record<string, unknown>;

function json(body: unknown, status = 200, headers?: Headers): Response {
  const next = new Headers(headers);
  next.set('content-type', 'application/json; charset=utf-8');
  next.set('cache-control', 'no-store');
  return new Response(JSON.stringify(body), { status, headers: next });
}

function fail(error: string, message: string, status: number) {
  return json({ error, message }, status);
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return hex(new Uint8Array(digest));
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesFromHex(value: string): Uint8Array | null {
  if (value.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(value)) return null;
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string, iterations: number): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, iterations);
  return `pbkdf2$${iterations}$${hex(salt)}$${hex(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, iterText, saltHex, hashHex] = stored.split('$');
  const iterations = Number(iterText);
  if (algo !== 'pbkdf2' || !saltHex || !hashHex || !Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return false;
  const salt = bytesFromHex(saltHex);
  const expected = bytesFromHex(hashHex);
  if (!salt || !expected) return false;
  const actual = await pbkdf2(password, salt, iterations);
  return timingSafeEqual(actual, expected);
}

export async function signWebhook(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return hex(new Uint8Array(sig));
}

async function verifyWebhook(secret: string | undefined, signature: string | null, body: string): Promise<PaymentProof | null> {
  if (!secret || !signature) return null;
  const expectedHex = await signWebhook(secret, body);
  const expected = bytesFromHex(expectedHex);
  const actual = bytesFromHex(signature.trim().toLowerCase());
  if (!expected || !actual || !timingSafeEqual(expected, actual)) return null;
  try {
    const parsed = JSON.parse(body) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const orderId = 'orderId' in parsed && typeof parsed.orderId === 'string' ? parsed.orderId : '';
    const providerRef = 'providerRef' in parsed && typeof parsed.providerRef === 'string' ? parsed.providerRef.trim() : '';
    if (!orderId || !providerRef) return null;
    return { orderId, providerRef };
  } catch {
    return null;
  }
}

function cookieValue(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=');
  }
  return null;
}

function writeCookie(token: string, request: Request, maxAge: number): string {
  const secure = new URL(request.url).protocol === 'https:';
  const parts = [`${COOKIE}=${token}`, 'HttpOnly', 'Path=/', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function readJson(request: Request, limit = 8000): Promise<{ ok: true; value: JsonRecord } | { ok: false; response: Response }> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) return { ok: false, response: fail('invalid', '请用 JSON 提交。', 415) };
  const raw = await request.text();
  if (raw.length > limit) return { ok: false, response: fail('invalid', '内容太长。', 400) };
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, response: fail('invalid', '格式不对。', 400) };
    return { ok: true, value: value as JsonRecord };
  } catch {
    return { ok: false, response: fail('invalid', '格式不对。', 400) };
  }
}

async function publicUser(store: AccountStore, user: UserRow): Promise<PublicUser> {
  const [balance, offeringSpend] = await Promise.all([store.balanceOf(user.id), store.totalOfferingSpend(user.id)]);
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    phone: user.phone,
    balance,
    offeringSpend,
    title: titleForSpend(offeringSpend),
    hasPassword: user.passwordHash.startsWith('pbkdf2$'),
    boardName: user.boardName === 'nick' ? 'nick' : 'mask',
    role: user.role === 'admin' ? 'admin' : 'user',
  };
}

async function currentUser(request: Request, deps: AccountDeps): Promise<UserRow | null> {
  const raw = cookieValue(request.headers.get('cookie'));
  if (!raw) return null;
  const dot = raw.indexOf('.');
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const token = raw.slice(dot + 1);
  const session = await deps.store.findSession(id, deps.now());
  if (!session) return null;
  const hash = await sha256Hex(`${deps.pepper}.${token}`);
  const expected = bytesFromHex(session.tokenHash);
  const actual = bytesFromHex(hash);
  if (!expected || !actual || !timingSafeEqual(expected, actual)) return null;
  const user = await deps.store.findUserById(session.userId);
  if (!user || user.disabled) return null;
  return user;
}

async function openSession(userId: string, request: Request, deps: AccountDeps): Promise<Headers> {
  const id = crypto.randomUUID();
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(`${deps.pepper}.${token}`);
  await deps.store.insertSession({ id, userId, tokenHash, expiresAt: deps.now() + SESSION_MS });
  const headers = new Headers();
  headers.append('set-cookie', writeCookie(`${id}.${token}`, request, SESSION_MS / 1000));
  return headers;
}

function clientKey(request: Request, pepper: string, action: string): Promise<string> {
  // 只取 Cloudflare 写入的地址做分桶。没有这枚头时共用 unknown，避免信任可伪造的转发头。
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  return sha256Hex(`${pepper}|${action}|${ip}`);
}

function inviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
}

function logFailure(path: string, error: string) {
  console.error(JSON.stringify({ message: 'account request failed', path, error }));
}

export async function handleAccountRequest(request: Request, deps: AccountDeps): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  if (!deps.pepper) return fail('unconfigured', '账户服务还没有配置会话密钥。排盘不受影响。', 503);

  try {
    if ((method === 'POST' || method === 'PUT') && !sameOrigin(request)) return fail('forbidden', '跨站提交已拒绝。', 403);

    if (method === 'GET' && path === '/api/auth/session') {
      const user = await currentUser(request, deps);
      return json({
        user: user ? await publicUser(deps.store, user) : null,
        smsEnabled: Boolean(deps.sendSms),
      });
    }

    if (method === 'POST' && path === '/api/auth/register') return register(request, deps);
    if (method === 'POST' && path === '/api/auth/login') return login(request, deps);
    if (method === 'POST' && path === '/api/auth/otp/request') return requestOtp(request, deps);
    if (method === 'POST' && path === '/api/auth/otp/verify') return verifyOtp(request, deps);
    if (method === 'POST' && path === '/api/auth/sms/request') return requestSms(request, deps);
    if (method === 'POST' && path === '/api/auth/sms/verify') return verifySms(request, deps);
    if (method === 'POST' && path === '/api/auth/phone/bind') return bindPhone(request, deps);
    if (method === 'POST' && path === '/api/auth/logout') return logout(request, deps);
    if (method === 'GET' && path === '/api/account') return accountHome(request, deps);
    if (method === 'POST' && path === '/api/account/profile') return updateProfile(request, deps);
    if (method === 'POST' && path === '/api/account/redeem') return redeemCode(request, deps);
    if (method === 'POST' && path === '/api/account/password') return setPassword(request, deps);
    if (method === 'POST' && path === '/api/checkin') return checkin(request, deps);
    if (method === 'POST' && path === '/api/entitlements/use') return usePass(request, deps);
    if (method === 'POST' && path === '/api/palm/report') return palmReport(request, deps);
    if (method === 'GET' && path === '/api/invites') return listInvites(request, deps);
    if (method === 'POST' && path === '/api/invites') return createInvite(request, deps);
    if (method === 'GET' && path === '/api/ledger') return ledger(request, deps);
    if (method === 'GET' && path === '/api/leaderboard') return leaderboard(deps);
    if (method === 'GET' && path === '/api/bonds') return bonds(deps);
    if (method === 'POST' && path === '/api/offerings') return createOffering(request, deps);
    if (method === 'GET' && path === '/api/recharge/catalog') return catalog(deps);
    if (method === 'POST' && path === '/api/recharge/orders') return createOrder(request, deps);
    if (method === 'POST' && path === '/api/recharge/cashier') return openCashier(request, deps);
    const payCredits = /^\/api\/recharge\/orders\/([0-9a-f-]{36})\/pay-credits$/.exec(path);
    if (payCredits && method === 'POST') return payLampOrderWithCredits(request, deps, payCredits[1] ?? '');
    if (method === 'GET' && path === '/api/recharge/orders') return listOrders(request, deps);
    if (method === 'POST' && path === '/api/recharge/webhook') return webhook(request, deps);
    if (method === 'GET' && path === '/api/charts') return readCharts(request, deps);
    if (method === 'PUT' && path === '/api/charts') return writeCharts(request, deps);
    if (method === 'GET' && path === '/api/content') return publicContent(request, deps);
    if (path.startsWith('/api/admin/')) return adminRoute(request, path, method, deps);

    const like = /^\/api\/offerings\/([0-9a-f-]{36})\/like$/.exec(path);
    if (like && method === 'POST') return toggleLike(request, deps, like[1] ?? '');

    return fail('not_found', '没有这个接口。', 404);
  } catch (error) {
    logFailure(path, error instanceof Error ? error.name : 'error');
    return fail('error', '账户服务暂时没有完成这次请求。', 500);
  }
}

async function register(request: Request, deps: AccountDeps): Promise<Response> {
  const key = await clientKey(request, deps.pepper, 'register');
  if (!(await deps.store.rateLimit(key, 5, WINDOW_MS, deps.now()))) return fail('rate_limited', '注册太频繁，请稍后再试。', 429);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const email = body.value.email == null || body.value.email === '' ? null : normalizeEmail(body.value.email);
  if (body.value.email && !email) return fail('invalid', '邮箱格式不对。', 400);
  if (body.value.phone) return fail('invalid', '密码注册请使用邮箱。手机号请在短信验证后绑定。', 400);
  if (!email) return fail('invalid', '请填写邮箱。', 400);
  const password = cleanPassword(body.value.password);
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  const displayName = cleanText(body.value.displayName, 5);
  if (!displayName) return fail('invalid', '怎么称呼请写 1 到 5 个字。', 400);
  const invite = typeof body.value.invite === 'string' ? body.value.invite.trim().toUpperCase() : '';
  if (invite && !/^[A-Z0-9]{8}$/.test(invite)) return fail('invalid', '引介码是 8 位。', 400);

  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    phone: null,
    passwordHash: await hashPassword(password, deps.iterations),
    displayName,
    createdAt: deps.now(),
    invitedBy: null,
    phoneVerified: false,
  };
  const inserted = await deps.store.insertUser(user);
  if (inserted === 'conflict') return fail('conflict', '这个邮箱或手机号已经注册。', 409);
  await grantStarter(deps, user.id);

  let inviteStatus: 'none' | 'ok' | 'rejected' = 'none';
  if (invite) {
    const granted = await deps.store.grantInvite({
      code: invite,
      userId: user.id,
      inviterDelta: INVITE_INVITER,
      inviteeDelta: INVITE_INVITEE,
      now: deps.now(),
      inviterLedgerId: crypto.randomUUID(),
      inviteeLedgerId: crypto.randomUUID(),
    });
    inviteStatus = granted;
  }
  const headers = await openSession(user.id, request, deps);
  return json({ user: await publicUser(deps.store, user), invite: inviteStatus }, 201, headers);
}

async function login(request: Request, deps: AccountDeps): Promise<Response> {
  const key = await clientKey(request, deps.pepper, 'login');
  if (!(await deps.store.rateLimit(key, 20, WINDOW_MS, deps.now()))) return fail('rate_limited', '登录太频繁，请稍后再试。', 429);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const loginId = typeof body.value.login === 'string' ? body.value.login.trim() : '';
  const password = typeof body.value.password === 'string' ? body.value.password : '';
  // 超长密码在散列前拒绝，避免占满 Worker 的 CPU 时间。
  if (password.length > 72) return fail('unauthorized', '邮箱、手机号或密码不对。', 401);
  const email = loginId.includes('@') ? normalizeEmail(loginId) : null;
  const phone = loginId.includes('@') ? null : normalizePhone(loginId);
  const user = email
    ? await deps.store.findUserByEmail(email)
    : phone
      ? await deps.store.findUserByPhone(phone)
      : await deps.store.findUserByUsername(loginId);
  const dummy = `pbkdf2$${deps.iterations}$${'00'.repeat(16)}$${'11'.repeat(32)}`;
  if (user && !user.passwordHash.startsWith('pbkdf2$')) {
    await verifyPassword(password || 'invalid-password', dummy);
    return fail('unauthorized', '这个账户没有设置密码，请用邮箱验证码登录。', 401);
  }
  const matches = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password || 'invalid-password', dummy);
  if (!user || !matches) return fail('unauthorized', '邮箱、手机号或密码不对。', 401);
  if (user.disabled) return fail('forbidden', '这个账户已停用。', 403);
  const headers = await openSession(user.id, request, deps);
  return json({ user: await publicUser(deps.store, user) }, 200, headers);
}

async function logout(request: Request, deps: AccountDeps): Promise<Response> {
  const raw = cookieValue(request.headers.get('cookie'));
  if (raw) {
    const id = raw.slice(0, raw.indexOf('.'));
    if (id) await deps.store.deleteSession(id);
  }
  const headers = new Headers();
  headers.append('set-cookie', writeCookie('', request, 0));
  return json({ user: null }, 200, headers);
}

async function requireUser(request: Request, deps: AccountDeps): Promise<{ ok: true; user: UserRow } | { ok: false; response: Response }> {
  const user = await currentUser(request, deps);
  if (!user) return { ok: false, response: fail('unauthorized', '请先登录。', 401) };
  return { ok: true, user };
}

async function listInvites(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const invites = await deps.store.listInvites(auth.user.id);
  return json({
    invites: invites.map((item) => ({ code: item.code, usesLeft: item.usesLeft, createdAt: item.createdAt })),
    max: MAX_INVITES_PER_USER,
    uses: INVITE_USES,
    invitee: INVITE_INVITEE,
    inviter: INVITE_INVITER,
  });
}

async function createInvite(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const key = await clientKey(request, deps.pepper, 'invite');
  if (!(await deps.store.rateLimit(`${key}:${auth.user.id}`, 10, WINDOW_MS, deps.now()))) return fail('rate_limited', '生成太频繁，请稍后再试。', 429);
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = inviteCode();
    const created = await deps.store.insertInvite({
      code,
      inviterId: auth.user.id,
      usesLeft: INVITE_USES,
      createdAt: deps.now(),
    }, MAX_INVITES_PER_USER);
    if (created) return json({ code, usesLeft: INVITE_USES }, 201);
  }
  return fail('conflict', `每人最多 ${MAX_INVITES_PER_USER} 枚引介码。`, 409);
}

const LEDGER_LABELS: Record<string, { label: string; paymentMethod: 'credits' | 'cash' | 'adjust' | 'grant' }> = {
  offering: { label: '象筹支付', paymentMethod: 'credits' },
  hold: { label: '象筹抵扣', paymentMethod: 'credits' },
  hold_release: { label: '象筹抵扣退回', paymentMethod: 'credits' },
  topup: { label: '现金充值入账', paymentMethod: 'cash' },
  recharge: { label: '现金充值入账', paymentMethod: 'cash' },
  adjust: { label: '后台调整', paymentMethod: 'adjust' },
  signup: { label: '注册赠送', paymentMethod: 'grant' },
  checkin: { label: '签到奖励', paymentMethod: 'grant' },
  invite_in: { label: '邀请奖励', paymentMethod: 'grant' },
  invite_out: { label: '邀请奖励', paymentMethod: 'grant' },
  invite_spend: { label: '好友消费返筹', paymentMethod: 'grant' },
};

async function ledger(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const entries = await deps.store.listLedger(auth.user.id, 30);
  return json({
    balance: await deps.store.balanceOf(auth.user.id),
    entries: entries.map((entry) => ({
      ...entry,
      label: LEDGER_LABELS[entry.reason]?.label ?? entry.reason,
      paymentMethod: LEDGER_LABELS[entry.reason]?.paymentMethod ?? 'grant',
    })),
  });
}

async function leaderboard(deps: AccountDeps): Promise<Response> {
  // 已付清的灯单自动写案上神龛（含历史已付灯单）；待支付的灯不会被同步进来。
  await deps.store.syncPaidLampOfferings();
  const rows = await deps.store.listOfferings(50);
  return json({
    offerings: rows.map((row, index) => ({
      id: row.id,
      rank: index + 1,
      name: row.displayName === '匿名' ? '匿名' : row.boardName === 'nick' ? row.displayName : maskName(row.displayName),
      title: titleForSpend(row.totalSpend),
      offeringTitle: row.title,
      body: row.body,
      spend: row.spend,
      likes: row.likes,
      createdAt: row.createdAt,
    })),
  });
}

async function createOffering(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const title = cleanText(body.value.title, 16);
  const text = cleanText(body.value.body, 80);
  const spend = typeof body.value.spend === 'number' ? body.value.spend : Number.NaN;
  if (!title || !text) return fail('invalid', '标题 1 到 16 字，正文 1 到 80 字。', 400);
  if (!isOfferingSpend(spend)) return fail('invalid', '请选择一档象筹。', 400);
  const ok = await deps.store.createOffering({
    ledgerId: crypto.randomUUID(),
    offeringId: crypto.randomUUID(),
    userId: auth.user.id,
    title,
    body: text,
    spend,
    now: deps.now(),
  });
  if (!ok) return fail('insufficient', '象筹不够，这次没有写上案，余额也没有变。', 402);
  return json({ user: await publicUser(deps.store, auth.user) }, 201);
}

async function toggleLike(request: Request, deps: AccountDeps, offeringId: string): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const result = await deps.store.toggleLike(offeringId, auth.user.id);
  if (!result) return fail('not_found', '没有这条献词。', 404);
  return json(result);
}

function catalog(deps: AccountDeps): Response {
  return json({
    checkout: deps.checkout?.provider ?? 'none',
    note: '象筹可抵扣事项：100 象筹抵 1 元，最多抵六成，不能和券一起用，也不能提现。充值档要等支付通知到账才加象筹。',
    products: PRODUCTS,
    packs: CREDIT_PACKS,
  });
}

async function createOrder(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const product = typeof body.value.productId === 'string' ? productById(body.value.productId) : null;
  if (!product) return fail('invalid', '没有这一项。', 400);
  const provider: PayProvider = body.value.provider === 'wechat' ? 'wechat' : 'alipay';
  const now = deps.now();
  await deps.store.expireOrders(now);
  if (product.grant === 'lamp' && body.value.payWithCredits === true) {
    return createCreditPaidLampOrder(deps, auth.user, product, cleanText(body.value.meta, 80) ?? '', now);
  }
  const pack = isCreditPack(product.id);
  const coupons = await deps.store.listCoupons(auth.user.id);
  const couponId = !pack && typeof body.value.couponId === 'string' ? body.value.couponId : '';
  const coupon = couponId ? coupons.find((item) => item.id === couponId && item.status === 'open') : undefined;
  if (couponId && !coupon) return fail('invalid', '这张券不能用。', 400);
  const balance = await deps.store.balanceOf(auth.user.id);
  const quote = quoteOrder({
    amountCents: product.amountCents,
    credits: balance,
    useCredits: !pack && body.value.useCredits === true && !coupon,
    couponOffCents: coupon?.offCents ?? 0,
  });
  const orderId = crypto.randomUUID();
  if (quote.creditUsed > 0) {
    const held = await deps.store.postLedger({
      id: crypto.randomUUID(),
      userId: auth.user.id,
      delta: -quote.creditUsed,
      reason: 'hold',
      ref: orderId,
      createdAt: now,
    }, quote.creditUsed);
    if (!held) return fail('insufficient', '象筹不够抵扣，订单没有生成。', 402);
  }
  if (coupon && !(await deps.store.holdCoupon(auth.user.id, coupon.id, orderId))) {
    return fail('conflict', '这张券刚才被用掉了。', 409);
  }
  const order: OrderRow = {
    id: orderId,
    userId: auth.user.id,
    sku: product.id,
    productId: product.id,
    amountCents: product.amountCents,
    points: 0,
    cashCents: quote.cashCents,
    creditUsed: quote.creditUsed,
    couponOffCents: quote.couponOffCents,
    meta: cleanText(body.value.meta, 80) ?? '',
    expiresAt: now + ORDER_TTL_MS,
    status: 'pending',
    provider: null,
    providerRef: null,
    createdAt: now,
  };
  await deps.store.insertOrder(order);
  const origin = new URL(request.url).origin;
  const checkout = await (deps.checkout ?? unconfiguredCheckout).start({
    order,
    provider,
    returnUrl: `${origin}/recharge?order=${order.id}`,
    notifyUrl: `${origin}/api/recharge/webhook`,
    clientIp: request.headers.get('cf-connecting-ip') ?? '127.0.0.1',
  });
  console.log(JSON.stringify({ message: 'recharge order created', orderId: order.id, checkout: checkout.mode, provider }));
  const message = checkout.mode === 'redirect'
    ? '正在前往收银台。付清之前，订单保持待支付，象筹不会增加。'
    : checkout.message || CASHIER_UNAVAILABLE;
  return json({
    order,
    quote,
    checkout,
    user: await publicUser(deps.store, auth.user),
    message,
  }, 201);
}

/** 祈福灯用象筹全额付清：100 象筹抵 1 元，扣筹后订单记已付并写案上神龛；不够筹不扣也不上榜。 */
async function createCreditPaidLampOrder(
  deps: AccountDeps,
  user: UserRow,
  product: { id: string; name: string; amountCents: number },
  meta: string,
  now: number,
): Promise<Response> {
  const spend = product.amountCents;
  const order: OrderRow = {
    id: crypto.randomUUID(),
    userId: user.id,
    sku: product.id,
    productId: product.id,
    amountCents: product.amountCents,
    points: 0,
    cashCents: 0,
    creditUsed: spend,
    couponOffCents: 0,
    meta,
    expiresAt: now + ORDER_TTL_MS,
    status: 'paid',
    provider: 'credits',
    providerRef: null,
    createdAt: now,
  };
  order.providerRef = order.id;
  const result = await deps.store.createCreditPaidLampOrder({
    order, ledgerId: crypto.randomUUID(), spend, now,
  });
  if (result !== 'paid') {
    return fail('insufficient', `象筹不够付清这盏灯（需 ${spend} 象筹）。没有扣筹，灯也没有上神龛。`, 402);
  }
  console.log(JSON.stringify({ message: 'lamp order paid with credits', orderId: order.id }));
  return json({
    order,
    quote: { cashCents: 0, creditUsed: spend, couponOffCents: 0 },
    checkout: { mode: 'credits', message: '已用象筹付清，灯已上万华神龛。' },
    user: await publicUser(deps.store, user),
    message: '已用象筹付清，灯已上万华神龛。',
  }, 201);
}

/** 已有待支付灯单用象筹补付剩余金额，付清后写案上神龛。 */
async function payLampOrderWithCredits(request: Request, deps: AccountDeps, orderId: string): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  await deps.store.expireOrders(deps.now());
  const result = await deps.store.payPendingLampOrderWithCredits({
    orderId, userId: auth.user.id, ledgerId: crypto.randomUUID(), now: deps.now(),
  });
  if (result === 'not_found') return fail('not_found', '没有这张灯单。', 404);
  if (result === 'not_pending') return fail('conflict', '这张灯单已经不能再付。', 409);
  if (result === 'insufficient') return fail('insufficient', '象筹不够付清这盏灯，没有扣筹，灯也没有上神龛。', 402);
  const order = await deps.store.findOrder(orderId);
  return json({
    order,
    user: await publicUser(deps.store, auth.user),
    message: '已用象筹付清，灯已上万华神龛。',
  });
}

async function openCashier(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const orderId = typeof body.value.orderId === 'string' ? body.value.orderId : '';
  const order = orderId ? await deps.store.findOrder(orderId) : null;
  if (!order || order.userId !== auth.user.id) return fail('not_found', '没有这张订单。', 404);
  if (order.status !== 'pending') return fail('conflict', '这张订单已经不能再付。', 409);
  const provider: PayProvider = body.value.provider === 'wechat' ? 'wechat' : 'alipay';
  const origin = new URL(request.url).origin;
  const checkout = await (deps.checkout ?? unconfiguredCheckout).start({
    order,
    provider,
    returnUrl: `${origin}/recharge?order=${order.id}`,
    notifyUrl: `${origin}/api/recharge/webhook`,
    clientIp: request.headers.get('cf-connecting-ip') ?? '127.0.0.1',
  });
  if (checkout.mode !== 'redirect') {
    return fail('cashier_unconfigured', checkout.message || CASHIER_UNAVAILABLE, 501);
  }
  return json({ url: checkout.url, orderId: order.id });
}

async function listOrders(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  await deps.store.expireOrders(deps.now());
  return json({ orders: await deps.store.listOrders(auth.user.id) });
}

async function locateOrder(deps: AccountDeps, orderId: string) {
  const candidates = [orderId, restoreOrderId(orderId)];
  for (const id of candidates) {
    const order = await deps.store.findOrder(id);
    if (order) return order;
  }
  return null;
}

async function webhook(request: Request, deps: AccountDeps): Promise<Response> {
  // 浏览器页面不能调用这里。没有可用的验签密钥就整段拒绝，避免把待支付误标成已支付。
  const raw = await request.text();
  if (raw.length > 32000) return fail('invalid', '内容太长。', 400);
  const ownSignature = request.headers.get('x-kuixiang-signature');
  let proof: { orderId: string; providerRef: string } | null = null;
  if (ownSignature) {
    if (!deps.paymentSecret) {
      logFailure('/api/recharge/webhook', 'payment_unconfigured');
      return fail('payment_unconfigured', '支付通道尚未接通，订单保持待支付。', 501);
    }
    proof = await verifyWebhook(deps.paymentSecret, ownSignature, raw);
  } else {
    const notice = await readProviderNotice(request, raw, deps.paymentEnv ?? {});
    if (!notice.configured) {
      logFailure('/api/recharge/webhook', 'payment_unconfigured');
      return fail('payment_unconfigured', '支付通知验签所需密钥尚未配置，订单保持待支付。', 501);
    }
    proof = notice.proof;
  }
  if (!proof) return fail('unauthorized', '支付通知验签没有通过。', 401);
  const order = await locateOrder(deps, proof.orderId);
  if (!order) return fail('not_found', '没有这张订单。', 404);
  if (!canSettlePayment({ secretConfigured: true, proof: { orderId: order.id, providerRef: proof.providerRef }, orderStatus: order.status })) {
    return json({ status: order.status, settled: false, credited: false });
  }
  const settled = await deps.store.settleOrder({
    orderId: order.id,
    providerRef: proof.providerRef,
    ledgerId: crypto.randomUUID(),
    now: deps.now(),
  });
  const product = productById(order.productId || order.sku);
  if (settled === 'settled' && product?.grant === 'lamp') await deps.store.syncPaidLampOfferings();
  console.log(JSON.stringify({ message: 'payment webhook', orderId: order.id, settled }));
  return json({
    status: settled === 'settled' ? 'paid' : order.status,
    settled: settled === 'settled',
    credited: settled === 'settled' && (product?.credits ?? 0) > 0,
  });
}

async function grantStarter(deps: AccountDeps, userId: string) {
  await deps.store.postLedger({
    id: crypto.randomUUID(),
    userId,
    delta: SIGNUP_GIFT,
    reason: 'signup',
    ref: 'signup',
    createdAt: deps.now(),
  }, null);
  for (let index = 1; index <= WELCOME_COUPON_COUNT; index += 1) {
    await deps.store.ensureCoupon(userId, `${WELCOME_COUPON_NAME}·${index}`, WELCOME_COUPON_OFF, deps.now() + WELCOME_COUPON_TTL_MS);
  }
}

async function requestOtp(request: Request, deps: AccountDeps): Promise<Response> {
  const key = await clientKey(request, deps.pepper, 'otp');
  if (!(await deps.store.rateLimit(key, 5, WINDOW_MS, deps.now()))) return fail('rate_limited', '验证码要得太勤，请稍后再试。', 429);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const email = normalizeEmail(body.value.email);
  if (!email) return fail('invalid', '邮箱格式不对。', 400);
  if (!deps.sendMail) return fail('mail_unconfigured', '验证码邮件尚未接通，没有发出验证码，也没有登录。', 501);
  const code = String((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1000000).padStart(6, '0');
  await deps.store.saveOtp(email, await sha256Hex(`${deps.pepper}|${email}|${code}`), deps.now() + 10 * 60 * 1000);
  const sent = await deps.sendMail(email, code);
  if (!sent) return fail('mail_unconfigured', '验证码邮件没有发出。', 502);
  return json({ sent: true });
}

async function verifyOtp(request: Request, deps: AccountDeps): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const email = normalizeEmail(body.value.email);
  const code = typeof body.value.code === 'string' ? body.value.code.trim() : '';
  if (!email || !/^\d{6}$/.test(code)) return fail('invalid', '请填写邮箱和 6 位验证码。', 400);
  if (!(await consumeOtpCode(deps, email, await sha256Hex(`${deps.pepper}|${email}|${code}`)))) {
    return fail('unauthorized', '验证码不对或已经过期。', 401);
  }
  let user = await deps.store.findUserByEmail(email);
  if (user?.disabled) return fail('forbidden', '这个账户已停用。', 403);
  let created = false;
  if (!user) {
    const displayName = cleanText(body.value.displayName, 5) ?? '新读者';
    user = {
      id: crypto.randomUUID(),
      email,
      phone: null,
      passwordHash: '',
      displayName,
      createdAt: deps.now(),
      invitedBy: null,
    };
    const inserted = await deps.store.insertUser(user);
    if (inserted === 'conflict') return fail('conflict', '这个邮箱已经注册。', 409);
    await grantStarter(deps, user.id);
    created = true;
    const invite = typeof body.value.invite === 'string' ? body.value.invite.trim().toUpperCase() : '';
    if (invite && /^[A-Z0-9]{8}$/.test(invite)) {
      await deps.store.grantInvite({
        code: invite,
        userId: user.id,
        inviterDelta: INVITE_INVITER,
        inviteeDelta: INVITE_INVITEE,
        now: deps.now(),
        inviterLedgerId: crypto.randomUUID(),
        inviteeLedgerId: crypto.randomUUID(),
      });
    }
  }
  const headers = await openSession(user.id, request, deps);
  return json({ user: await publicUser(deps.store, user), created }, 200, headers);
}

async function accountHome(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  await deps.store.expireOrders(deps.now());
  const [coupons, orders, tarot, dream, lot] = await Promise.all([
    deps.store.listCoupons(auth.user.id),
    deps.store.listOrders(auth.user.id),
    deps.store.entitlement(auth.user.id, 'tarot'),
    deps.store.entitlement(auth.user.id, 'dream'),
    deps.store.entitlement(auth.user.id, 'lot'),
  ]);
  return json({ user: await publicUser(deps.store, auth.user), coupons, orders, passes: { tarot, dream, lot } });
}

async function updateProfile(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const displayName = cleanText(body.value.displayName, 5);
  if (body.value.displayName != null && !displayName) return fail('invalid', '怎么称呼请写 1 到 5 个字。', 400);
  const email = body.value.email == null || body.value.email === '' ? null : normalizeEmail(body.value.email);
  if (body.value.email && !email) return fail('invalid', '邮箱格式不对。', 400);
  if (email) {
    const other = await deps.store.findUserByEmail(email);
    if (other && other.id !== auth.user.id) return fail('conflict', '这个邮箱已经有人使用。', 409);
    await deps.store.updateUser(auth.user.id, { email });
    auth.user.email = email;
  }
  if (displayName) {
    await deps.store.updateUser(auth.user.id, { displayName });
    auth.user.displayName = displayName;
  }
  if (body.value.boardName === 'mask' || body.value.boardName === 'nick') {
    await deps.store.updateUser(auth.user.id, { boardName: body.value.boardName });
    auth.user.boardName = body.value.boardName;
  }
  return json({ user: await publicUser(deps.store, auth.user) });
}

async function bonds(deps: AccountDeps): Promise<Response> {
  const seats = await deps.store.listPublicHonors(12);
  return json({ seats });
}

async function redeemCode(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const code = typeof body.value.code === 'string' ? body.value.code.trim().toUpperCase() : '';
  const delta = REDEEM_CODES[code];
  if (!delta) return fail('invalid', '没有这枚兑换码。', 400);
  const entries = await deps.store.listLedger(auth.user.id, 200);
  if (entries.some((entry) => entry.ref === `redeem:${code}`)) return fail('conflict', '这枚兑换码你已经用过。', 409);
  await deps.store.postLedger({
    id: crypto.randomUUID(),
    userId: auth.user.id,
    delta,
    reason: 'signup',
    ref: `redeem:${code}`,
    createdAt: deps.now(),
  }, null);
  return json({ user: await publicUser(deps.store, auth.user), credited: delta });
}

async function setPassword(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const next = cleanPassword(body.value.password);
  if (!next) return fail('invalid', '密码需要 8 到 72 位。', 400);
  if (auth.user.passwordHash.startsWith('pbkdf2$')) {
    const current = typeof body.value.current === 'string' ? body.value.current : '';
    if (!(await verifyPassword(current, auth.user.passwordHash))) return fail('unauthorized', '当前密码不对。', 401);
  }
  const passwordHash = await hashPassword(next, deps.iterations);
  await deps.store.updateUser(auth.user.id, { passwordHash });
  auth.user.passwordHash = passwordHash;
  return json({ user: await publicUser(deps.store, auth.user) });
}

async function checkin(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const day = shanghaiDate(deps.now());
  const result = await deps.store.checkin(auth.user.id, day);
  if (result === 'already') return fail('conflict', '今天已经签过。', 409);
  await deps.store.postLedger({
    id: crypto.randomUUID(),
    userId: auth.user.id,
    delta: CHECKIN_CREDITS,
    reason: 'checkin',
    ref: day,
    createdAt: deps.now(),
  }, null);
  return json({ user: await publicUser(deps.store, auth.user), day });
}

async function usePass(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const kind = body.value.kind === 'tarot' || body.value.kind === 'dream' || body.value.kind === 'lot' ? body.value.kind : '';
  if (!kind) return fail('invalid', '没有这种次数。', 400);
  const ok = await deps.store.useEntitlement(auth.user.id, kind);
  if (!ok) return fail('insufficient', '没有可用次数。支付完成之前不会增加。', 402);
  return json({ left: await deps.store.entitlement(auth.user.id, kind) });
}

async function requestSms(request: Request, deps: AccountDeps): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const phone = normalizePhone(body.value.phone);
  if (!phone) return fail('invalid', '请填写 11 位大陆手机号。', 400);
  // 未开通时先说清，不消耗任何限频额度，也不在页面上显示验证码。
  if (!deps.sendSms) return fail('sms_unconfigured', '短信暂未开通。这次没有发出验证码，也没有登录。', 501);
  const now = deps.now();
  const ipKey = await clientKey(request, deps.pepper, 'sms');
  if (!(await deps.store.rateLimit(ipKey, SMS_IP_MAX, WINDOW_MS, now))) {
    return fail('rate_limited', '短信要得太勤，请稍后再试。', 429);
  }
  // 手机号只以散列进限频表，不落明文。同号 60 秒一条、每天最多 10 条。
  const gapKey = await sha256Hex(`${deps.pepper}|sms-phone-gap|${phone}`);
  if (!(await deps.store.rateLimit(gapKey, 1, SMS_PHONE_GAP_MS, now))) {
    return fail('rate_limited', '验证码刚发过，请 60 秒后再要。', 429);
  }
  const dayKey = await sha256Hex(`${deps.pepper}|sms-phone-day|${phone}|${shanghaiDate(now)}`);
  if (!(await deps.store.rateLimit(dayKey, SMS_PHONE_DAILY_MAX, 24 * 60 * 60 * 1000, now))) {
    return fail('rate_limited', '这个手机号今天要的验证码已经够多了，请明天再试。', 429);
  }
  const code = String((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1000000).padStart(6, '0');
  await deps.store.saveOtp(`sms:${phone}`, await sha256Hex(`${deps.pepper}|sms|${phone}|${code}`), now + SMS_CODE_TTL_MS);
  const sent = await deps.sendSms(phone, code).catch(() => false);
  if (!sent) return fail('sms_failed', '短信没有发出，请稍后再试。', 502);
  return json({ sent: true, expiresInSeconds: SMS_CODE_TTL_MS / 1000 });
}

function phoneIsVerified(user: UserRow): boolean {
  if (!user.phone) return false;
  if (user.phoneVerified) return true;
  // 迁移前：没有密码的短信号视为已验证。
  return !user.passwordHash;
}

/** 校验验证码：有效期内最多错 5 次，对了才删。 */
async function consumeOtpCode(deps: AccountDeps, key: string, actualHex: string): Promise<boolean> {
  const saved = await deps.store.peekOtp(key, deps.now());
  const expected = bytesFromHex(saved?.codeHash ?? '');
  const actual = bytesFromHex(actualHex);
  if (!saved || !expected || !actual || !timingSafeEqual(expected, actual)) {
    if (saved) await deps.store.failOtp(key, OTP_MAX_ATTEMPTS);
    return false;
  }
  await deps.store.deleteOtp(key);
  return true;
}

async function consumeSmsCode(deps: AccountDeps, phone: string, code: string): Promise<boolean> {
  return consumeOtpCode(deps, `sms:${phone}`, await sha256Hex(`${deps.pepper}|sms|${phone}|${code}`));
}

/** 未验证占用的手机号在机主完成短信核验后让出，避免抢注挡住真正机主。 */
async function releaseUnverifiedPhone(deps: AccountDeps, phone: string): Promise<UserRow | null> {
  const existing = await deps.store.findUserByPhone(phone);
  if (!existing) return null;
  if (phoneIsVerified(existing)) return existing;
  if (!existing.email && !existing.username) {
    await deps.store.updateUser(existing.id, { passwordHash: '', phoneVerified: true });
    await deps.store.deleteUserSessions(existing.id);
    existing.passwordHash = '';
    existing.phoneVerified = true;
    return existing;
  }
  await deps.store.clearUnverifiedPhone(existing.id);
  return null;
}

async function verifySms(request: Request, deps: AccountDeps): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const phone = normalizePhone(body.value.phone);
  const code = typeof body.value.code === 'string' ? body.value.code.trim() : '';
  if (!phone || !/^\d{6}$/.test(code)) return fail('invalid', '请填写手机号和 6 位验证码。', 400);
  if (!(await consumeSmsCode(deps, phone, code))) return fail('unauthorized', '验证码不对或已经过期。', 401);
  const claimed = await deps.store.findUserByPhone(phone);
  if (claimed?.disabled) return fail('forbidden', '这个账户已停用。', 403);
  let user = await releaseUnverifiedPhone(deps, phone);
  if (user?.disabled) return fail('forbidden', '这个账户已停用。', 403);
  let created = false;
  if (!user) {
    user = {
      id: crypto.randomUUID(),
      email: null,
      phone,
      passwordHash: '',
      displayName: cleanText(body.value.displayName, 5) ?? '新读者',
      createdAt: deps.now(),
      invitedBy: null,
      phoneVerified: true,
    };
    const inserted = await deps.store.insertUser(user);
    if (inserted === 'conflict') return fail('conflict', '这个手机号已经注册。', 409);
    await grantStarter(deps, user.id);
    created = true;
    const invite = typeof body.value.invite === 'string' ? body.value.invite.trim().toUpperCase() : '';
    if (invite && /^[A-Z0-9]{8}$/.test(invite)) {
      await deps.store.grantInvite({
        code: invite,
        userId: user.id,
        inviterDelta: INVITE_INVITER,
        inviteeDelta: INVITE_INVITEE,
        now: deps.now(),
        inviterLedgerId: crypto.randomUUID(),
        inviteeLedgerId: crypto.randomUUID(),
      });
    }
  }
  const headers = await openSession(user.id, request, deps);
  return json({ user: await publicUser(deps.store, user), created }, 200, headers);
}

/** 已有账号绑定（或换绑）手机号：先登录，验证码与短信登录同一套，号被别人占用回 409。 */
async function bindPhone(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const phone = normalizePhone(body.value.phone);
  const code = typeof body.value.code === 'string' ? body.value.code.trim() : '';
  if (!phone || !/^\d{6}$/.test(code)) return fail('invalid', '请填写手机号和 6 位验证码。', 400);
  if (!(await consumeSmsCode(deps, phone, code))) return fail('unauthorized', '验证码不对或已经过期。', 401);
  const occupant = await deps.store.findUserByPhone(phone);
  if (occupant && occupant.id !== auth.user.id && phoneIsVerified(occupant)) {
    return fail('conflict', '这个手机号已经绑在别的账户上。', 409);
  }
  const bound = await deps.store.bindPhone(auth.user.id, phone);
  if (bound === 'conflict') return fail('conflict', '这个手机号已经绑在别的账户上。', 409);
  auth.user.phone = phone;
  auth.user.phoneVerified = true;
  return json({ user: await publicUser(deps.store, auth.user) });
}

async function palmReport(request: Request, deps: AccountDeps): Promise<Response> {
  const raw = await request.text();
  if (raw.length > 1_500_000) return fail('invalid', '照片太大，没有生成报告。', 400);
  if (!deps.readVision) return json({ ready: false, message: VISION_OFF });
  let mode: 'palm' | 'face' = 'palm';
  let hand = '';
  let image = '';
  if (raw) {
    try {
      const body = JSON.parse(raw) as { mode?: string; hand?: string; image?: string };
      if (body.mode === 'face') mode = 'face';
      hand = typeof body.hand === 'string' ? body.hand.slice(0, 4) : '';
      image = typeof body.image === 'string' ? body.image : '';
    } catch {
      return fail('invalid', '照片没有读成，没有生成报告。', 400);
    }
  }
  if (!image) return json({ ready: false, message: '还没有照片，没有生成报告。' });
  const result = await deps.readVision({ mode, hand, image }).catch(() => ({ ready: false as const, message: '解读没有完成，没有编造内容。' }));
  if (!result.ready || !result.text.trim()) {
    return json({ ready: false, message: result.ready ? '解读没有返回文字，没有编造内容。' : result.message });
  }
  return json({ ready: true, text: result.text });
}

async function tokenMatches(presented: string, expected: string): Promise<boolean> {
  const left = bytesFromHex(await sha256Hex(presented));
  const right = bytesFromHex(await sha256Hex(expected));
  return Boolean(left && right && timingSafeEqual(left, right));
}

async function requireAdmin(request: Request, deps: AccountDeps): Promise<{ ok: true; user: UserRow } | { ok: false; response: Response }> {
  const user = await currentUser(request, deps);
  if (!user || user.role !== 'admin') return { ok: false, response: fail('forbidden', '需要管理员。', 403) };
  return { ok: true, user };
}

function cleanNote(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const note = value.trim();
  if (!note || note.length > 200) return null;
  return note;
}

function wholeAmount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  if (value < -1_000_000_000 || value > 1_000_000_000) return null;
  return value;
}

async function adminRoute(request: Request, path: string, method: string, deps: AccountDeps): Promise<Response> {
  if (method === 'POST' && path === '/api/admin/bootstrap') return bootstrapAdmin(request, deps);
  const auth = await requireAdmin(request, deps);
  if (!auth.ok) return auth.response;
  if (method === 'GET' && path === '/api/admin/users') return adminUsers(request, deps);
  if (method === 'POST' && path === '/api/admin/users') return adminCreateUser(request, deps, auth.user.id);
  if (method === 'GET' && path === '/api/admin/log') return adminLog(deps);
  if (method === 'GET' && path === '/api/admin/orders') return adminOrders(request, deps);
  if (method === 'GET' && path === '/api/admin/orders/export') return adminOrdersExport(request, deps);
  if (method === 'GET' && path === '/api/admin/stats') return adminStats(deps);
  if (method === 'GET' && path === '/api/admin/content') return adminContentList(request, deps);
  if (method === 'PUT' && path === '/api/admin/content') return adminContentPut(request, deps, auth.user.id);
  if (method === 'GET' && path === '/api/admin/audit') return adminAuditList(request, deps);
  const userPath = /^\/api\/admin\/users\/([0-9a-f-]{36})\/(adjust|password|status)$/.exec(path);
  if (userPath && method === 'POST') {
    const id = userPath[1] ?? '';
    const action = userPath[2];
    if (action === 'adjust') return adminAdjust(request, deps, auth.user.id, id);
    if (action === 'password') return adminResetPassword(request, deps, auth.user.id, id);
    return adminSetStatus(request, deps, auth.user.id, id);
  }
  return fail('not_found', '没有这个管理接口。', 404);
}

/**
 * 管理员操作日志。尽力写：主操作已经落账时，日志表还没迁移（0006 未跑）
 * 不该把充值/封禁打成 500；写失败只记服务端日志。
 * detail 绝不放密码。
 */
async function audit(deps: AccountDeps, actorId: string, action: string, target: string, detail: Record<string, unknown>): Promise<void> {
  try {
    await deps.store.recordAudit({
      id: crypto.randomUUID(),
      actorId,
      action,
      target,
      detail: JSON.stringify(detail),
      createdAt: deps.now(),
    });
  } catch {
    logFailure('/api/admin/audit', 'audit_write_failed');
  }
}

async function bootstrapAdmin(request: Request, deps: AccountDeps): Promise<Response> {
  const expected = deps.bootstrapToken ?? '';
  if (!expected) return fail('unconfigured', '没有配置 ADMIN_BOOTSTRAP_TOKEN。', 503);
  const header = request.headers.get('authorization') ?? '';
  const presented = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
  if (!presented || !(await tokenMatches(presented, expected))) return fail('forbidden', '引导口令不对。', 403);
  if (await deps.store.countAdmins() > 0) return fail('conflict', '已经有管理员，不能再引导。', 409);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const username = typeof body.value.username === 'string' ? body.value.username.trim() : '';
  const password = cleanPassword(body.value.password);
  if (!/^[A-Za-z0-9._@+-]{2,64}$/.test(username)) return fail('invalid', '用户名需要 2 到 64 位，只能用字母、数字和 . _ @ + -。', 400);
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  const email = username.includes('@') ? normalizeEmail(username) : null;
  const phone = !email ? normalizePhone(username) : null;
  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    phone,
    username: email || phone ? null : username,
    passwordHash: await hashPassword(password, deps.iterations),
    displayName: cleanText(body.value.displayName, 16) ?? '管理员',
    createdAt: deps.now(),
    invitedBy: null,
    role: 'admin',
    phoneVerified: Boolean(phone),
  };
  const inserted = await deps.store.insertUser(user);
  if (inserted === 'conflict') return fail('conflict', '这个用户名已经注册。', 409);
  await audit(deps, user.id, 'admin.bootstrap', user.id, { username });
  return json({ user: await publicUser(deps.store, user) }, 201);
}

async function adminUsers(request: Request, deps: AccountDeps): Promise<Response> {
  const query = new URL(request.url).searchParams.get('q') ?? '';
  const users = await deps.store.searchUsers(query);
  const listed = await Promise.all(users.map(async (user) => ({
    ...(await publicUser(deps.store, user)),
    disabled: Boolean(user.disabled),
    username: user.username ?? null,
    creditsBySource: await deps.store.creditsBySource(user.id),
  })));
  return json({ users: listed });
}

async function adminCreateUser(request: Request, deps: AccountDeps, actorId: string): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const email = body.value.email == null || body.value.email === '' ? null : normalizeEmail(body.value.email);
  const phone = body.value.phone == null || body.value.phone === '' ? null : normalizePhone(body.value.phone);
  const username = typeof body.value.username === 'string' ? body.value.username.trim() : '';
  if (body.value.email && !email) return fail('invalid', '邮箱格式不对。', 400);
  if (body.value.phone && !phone) return fail('invalid', '请填写 11 位大陆手机号。', 400);
  if (username && !/^[A-Za-z0-9._@+-]{2,64}$/.test(username)) return fail('invalid', '用户名格式不对。', 400);
  if (!email && !phone && !username) return fail('invalid', '请填写手机号、邮箱或用户名。', 400);
  const password = cleanPassword(body.value.password);
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  const balance = body.value.balance == null || body.value.balance === '' ? 0 : wholeAmount(body.value.balance);
  if (balance == null) return fail('invalid', '余额要是整数。', 400);
  const note = balance === 0 ? '开户' : cleanNote(body.value.note);
  if (balance !== 0 && !note) return fail('invalid', '设置余额时要写说明。', 400);
  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    phone,
    username: username || null,
    passwordHash: await hashPassword(password, deps.iterations),
    displayName: cleanText(body.value.displayName, 16) ?? '新用户',
    createdAt: deps.now(),
    invitedBy: null,
    role: 'user',
    phoneVerified: Boolean(phone),
  };
  const inserted = await deps.store.insertUser(user);
  if (inserted === 'conflict') return fail('conflict', '这个邮箱、手机号或用户名已经注册。', 409);
  if (balance !== 0 && note) {
    await deps.store.recordAdjustment({
      id: crypto.randomUUID(),
      ledgerId: crypto.randomUUID(),
      userId: user.id,
      actorId,
      delta: balance,
      note,
      now: deps.now(),
    });
  }
  await audit(deps, actorId, 'user.create', user.id, {
    label: username || email || phone || user.displayName,
    balance,
    note: balance !== 0 ? note : undefined,
  });
  return json({ user: { ...(await publicUser(deps.store, user)), disabled: false, username: user.username ?? null } }, 201);
}

async function adminAdjust(request: Request, deps: AccountDeps, actorId: string, userId: string): Promise<Response> {
  const user = await deps.store.findUserById(userId);
  if (!user) return fail('not_found', '没有这个用户。', 404);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const delta = wholeAmount(body.value.delta);
  const note = cleanNote(body.value.note);
  if (delta == null || delta === 0) return fail('invalid', '金额要是非零整数。正数是充入，负数是扣减。', 400);
  if (!note) return fail('invalid', '请填写说明。', 400);
  const ok = await deps.store.recordAdjustment({
    id: crypto.randomUUID(),
    ledgerId: crypto.randomUUID(),
    userId,
    actorId,
    delta,
    note,
    now: deps.now(),
  });
  if (!ok) return fail('conflict', '这次调整没有记下。', 409);
  const balance = await deps.store.balanceOf(userId);
  await audit(deps, actorId, 'user.adjust', userId, { delta, note, balanceAfter: balance });
  return json({ balance });
}

function generatedPassword(): string {
  // 去掉易混字符；只在重置响应里出现一次，不落日志、不进审计 detail。
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `Kx-${[...bytes].map((byte) => alphabet[byte % alphabet.length]).join('')}`;
}

/**
 * 重置密码：body 带 password 就用它（旧调用兼容，响应不回显）；
 * 不带（{}）则服务端生成新密码，响应含 password，只显示这一次。
 * 两种都删掉该用户全部 sessions，旧登录立刻失效。
 */
async function adminResetPassword(request: Request, deps: AccountDeps, actorId: string, userId: string): Promise<Response> {
  const user = await deps.store.findUserById(userId);
  if (!user) return fail('not_found', '没有这个用户。', 404);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const supplied = body.value.password != null && body.value.password !== '';
  const password = supplied ? cleanPassword(body.value.password) : generatedPassword();
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  await deps.store.updateUser(userId, { passwordHash: await hashPassword(password, deps.iterations) });
  await deps.store.deleteUserSessions(userId);
  await audit(deps, actorId, 'user.password_reset', userId, { generated: !supplied });
  return supplied ? json({ ok: true, generated: false }) : json({ ok: true, generated: true, password });
}

/**
 * 封禁/解封：reason 必填并进审计。封禁删掉该用户全部 sessions 立刻失效；
 * 之后密码登录、邮箱验证码、短信验证码三条路径都校验 disabled，
 * currentUser 也拒已停用账户（双保险）。
 */
async function adminSetStatus(request: Request, deps: AccountDeps, actorId: string, userId: string): Promise<Response> {
  const user = await deps.store.findUserById(userId);
  if (!user) return fail('not_found', '没有这个用户。', 404);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  if (typeof body.value.disabled !== 'boolean') return fail('invalid', '请说明是停用还是启用。', 400);
  const reason = cleanNote(body.value.reason);
  if (!reason) return fail('invalid', '请填写封禁/解封原因。', 400);
  if (body.value.disabled && userId === actorId) {
    return fail('conflict', '不能停用自己。', 409);
  }
  if (user.role === 'admin' && body.value.disabled && await deps.store.countAdmins() < 2) {
    return fail('conflict', '不能停用最后一位管理员。', 409);
  }
  await deps.store.updateUser(userId, { disabled: body.value.disabled });
  if (body.value.disabled) await deps.store.deleteUserSessions(userId);
  await audit(deps, actorId, body.value.disabled ? 'user.disable' : 'user.enable', userId, { reason });
  return json({ disabled: body.value.disabled, reason });
}

async function adminLog(deps: AccountDeps): Promise<Response> {
  const rows = await deps.store.listActivity(100);
  const labels = new Map<string, string>();
  for (const row of rows) {
    for (const id of [row.userId, row.actorId]) {
      if (labels.has(id)) continue;
      const user = await deps.store.findUserById(id);
      labels.set(id, user ? (user.username || user.email || user.phone || user.displayName) : id);
    }
  }
  return json({
    entries: rows.map((row) => ({
      ...row,
      userLabel: labels.get(row.userId) ?? row.userId,
      actorLabel: labels.get(row.actorId) ?? row.actorId,
    })),
  });
}

// ---- 后台：订单 / 统计 / 内容 / 审计（migration 0006）----

function pageParams(url: URL): { page: number; pageSize: number } {
  const page = Number.parseInt(url.searchParams.get('page') ?? '', 10);
  const pageSize = Number.parseInt(url.searchParams.get('pageSize') ?? '', 10);
  return {
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    pageSize: Number.isInteger(pageSize) ? Math.min(100, Math.max(1, pageSize)) : 20,
  };
}

const ORDER_STATUSES = new Set(['pending', 'paid', 'cancelled', 'expired']);

/**
 * from/to 解析：YYYY-MM-DD 按上海自然日（to 含整天）；
 * 纯数字按毫秒时间戳；其余按 ISO 时间，to 含该时刻。
 * 返回 { from, toExclusive }，任一非法回 null。
 */
function orderTimeRange(url: URL): { from: number | null; toExclusive: number | null } | null {
  const parse = (raw: string | null, isTo: boolean): number | null | 'invalid' => {
    if (raw == null || raw.trim() === '') return null;
    const value = raw.trim();
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (day) {
      const y = Number(day[1]); const m = Number(day[2]); const d = Number(day[3]);
      const utc = Date.UTC(y, m - 1, d);
      const check = new Date(utc);
      if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return 'invalid';
      const start = utc - 8 * 60 * 60 * 1000; // 上海 0 点
      return isTo ? start + 24 * 60 * 60 * 1000 : start;
    }
    if (/^\d{10,}$/.test(value)) {
      const ms = Number(value);
      return isTo ? ms + 1 : ms;
    }
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) return 'invalid';
    return isTo ? parsed + 1 : parsed;
  };
  const from = parse(url.searchParams.get('from'), false);
  const toExclusive = parse(url.searchParams.get('to'), true);
  if (from === 'invalid' || toExclusive === 'invalid') return null;
  return { from, toExclusive };
}

function orderFilter(url: URL): { user?: string; status?: string; from: number | null; toExclusive: number | null } | null {
  const status = (url.searchParams.get('status') ?? '').trim();
  if (status && !ORDER_STATUSES.has(status)) return null;
  const range = orderTimeRange(url);
  if (!range) return null;
  const user = (url.searchParams.get('user') ?? '').trim().slice(0, 100);
  return { user: user || undefined, status: status || undefined, ...range };
}

function paymentMethodLabel(row: { status: string; provider: string | null; cashCents: number; creditUsed: number }): string {
  if (row.status === 'paid' && row.provider === 'credits') return '象筹支付';
  if (row.status === 'paid' && row.creditUsed > 0 && row.cashCents > 0) return '象筹抵扣+现金';
  if (row.status === 'paid') return '现金支付';
  if (row.status === 'pending' && row.creditUsed > 0) return '象筹已抵扣，待付现金';
  if (row.status === 'pending') return '待支付';
  return '—';
}

async function adminOrders(request: Request, deps: AccountDeps): Promise<Response> {
  const url = new URL(request.url);
  const filter = orderFilter(url);
  if (!filter) return fail('invalid', '筛选条件不对：status 只能是 pending/paid/cancelled/expired，from/to 用日期或时间。', 400);
  const { page, pageSize } = pageParams(url);
  const { orders, total } = await deps.store.listAdminOrders({
    ...filter,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  return json({
    orders: orders.map((row) => ({
      id: row.id,
      userId: row.userId,
      userLabel: row.userLabel,
      amountCents: row.amountCents,
      totalCents: row.totalCents,
      cashCents: row.cashCents,
      creditUsed: row.creditUsed,
      provider: row.provider,
      paymentMethod: paymentMethodLabel(row),
      status: row.status,
      createdAt: row.createdAt,
      note: row.note,
    })),
    total,
    page,
    pageSize,
  });
}

function shanghaiStamp(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}:${pick('second')}`;
}

function csvCell(value: string | number): string {
  let text = String(value);
  // 防表格公式注入：以 = + - @ 开头的单元格加前导单引号。
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function adminOrdersExport(request: Request, deps: AccountDeps): Promise<Response> {
  const url = new URL(request.url);
  const filter = orderFilter(url);
  if (!filter) return fail('invalid', '筛选条件不对：status 只能是 pending/paid/cancelled/expired，from/to 用日期或时间。', 400);
  // 导出同筛选、不分页，上限 10000 行防一次拉爆 Worker。
  const { orders } = await deps.store.listAdminOrders({ ...filter, limit: 10_000, offset: 0 });
  const lines = ['id,user,amount_cents,status,created_at,note,payment_method,total_cents,cash_cents,credit_used'];
  for (const row of orders) {
    lines.push([
      csvCell(row.id),
      csvCell(row.userLabel),
      csvCell(row.amountCents),
      csvCell(row.status),
      csvCell(shanghaiStamp(row.createdAt)),
      csvCell(row.note),
      csvCell(paymentMethodLabel(row)),
      csvCell(row.totalCents),
      csvCell(row.cashCents),
      csvCell(row.creditUsed),
    ].join(','));
  }
  const headers = new Headers({
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="orders-${shanghaiDate(deps.now())}.csv"`,
    'cache-control': 'no-store',
  });
  // BOM 让 Excel 正确识别中文。
  return new Response(`\uFEFF${lines.join('\r\n')}\r\n`, { status: 200, headers });
}

function shanghaiDayStart(now: number): number {
  const [y, m, d] = shanghaiDate(now).split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) - 8 * 60 * 60 * 1000;
}

async function adminStats(deps: AccountDeps): Promise<Response> {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStart = shanghaiDayStart(deps.now());
  const d7Start = todayStart - 6 * dayMs;
  const d30Start = todayStart - 29 * dayMs;
  const days = Array.from({ length: 30 }, (_, i) => {
    const start = d30Start + i * dayMs;
    return { day: shanghaiDate(start), start, end: start + dayMs };
  });
  // 口径见 account-sql.ts / account-store.ts：活跃=窗口内 ledger 或 checkins 去重用户；
  // 收入=paid 订单实付现金分按 created_at 归日；窗口均为上海自然日、含今日。
  const stats = await deps.store.adminStats({
    todayStart,
    d7Start,
    d30Start,
    todayDay: shanghaiDate(todayStart),
    d7Day: shanghaiDate(d7Start),
    d30Day: shanghaiDate(d30Start),
    days,
  });
  return json(stats);
}

type ContentDef = { key: string; label: string; defaultValue: string };

/**
 * 可编辑内容注册表：签诗条目（lot.<签号>.<字段>）+ 页面文案
 * （site.name、page.<页>.title/description/section.<i>.h/p.<j>、faq.<i>.q/a）。
 * 内置默认值来自 lots.ts 与 content/site.json，与前台打包的同一份；
 * 覆盖值存 content_overrides，删行即回退默认。PUT 只许注册表内的键。
 */
const CONTENT_DEFS: ContentDef[] = (() => {
  const defs: ContentDef[] = [{ key: 'site.name', label: '站名', defaultValue: siteContent.name }];
  const lotFields: Array<[keyof (typeof LOTS)[number], string]> = [
    ['poem', '签诗'], ['explain', '解签'], ['work', '事业'], ['wealth', '财运'],
    ['marriage', '姻缘'], ['health', '健康'], ['travel', '出行'],
  ];
  for (const lot of LOTS) {
    for (const [field, label] of lotFields) {
      defs.push({ key: `lot.${lot.id}.${field}`, label: `第${lot.id}签·${label}`, defaultValue: String(lot[field]) });
    }
  }
  const pages = siteContent.pages as Record<string, { title: string; description: string; sections: Array<{ h: string; p: string[] }> }>;
  for (const [pageId, page] of Object.entries(pages)) {
    defs.push({ key: `page.${pageId}.title`, label: `${page.title}·标题`, defaultValue: page.title });
    defs.push({ key: `page.${pageId}.description`, label: `${page.title}·描述`, defaultValue: page.description });
    page.sections.forEach((section, i) => {
      defs.push({ key: `page.${pageId}.section.${i}.h`, label: `${page.title}·第${i + 1}节标题`, defaultValue: section.h });
      section.p.forEach((paragraph, j) => {
        defs.push({ key: `page.${pageId}.section.${i}.p.${j}`, label: `${page.title}·第${i + 1}节第${j + 1}段`, defaultValue: paragraph });
      });
    });
  }
  const faq = siteContent.faq as Array<{ q: string; a: string }>;
  faq.forEach((item, i) => {
    defs.push({ key: `faq.${i}.q`, label: `常见问答${i + 1}·问`, defaultValue: item.q });
    defs.push({ key: `faq.${i}.a`, label: `常见问答${i + 1}·答`, defaultValue: item.a });
  });
  return defs;
})();

const CONTENT_BY_KEY = new Map(CONTENT_DEFS.map((def) => [def.key, def]));

function contentItem(def: ContentDef, override: { value: string; updatedBy: string; updatedAt: number } | undefined) {
  return {
    key: def.key,
    label: def.label,
    defaultValue: def.defaultValue,
    value: override?.value ?? def.defaultValue,
    overridden: Boolean(override),
    updatedBy: override?.updatedBy ?? null,
    updatedAt: override?.updatedAt ?? null,
  };
}

async function adminContentList(request: Request, deps: AccountDeps): Promise<Response> {
  const prefix = new URL(request.url).searchParams.get('prefix') ?? '';
  const overrides = new Map((await deps.store.listContentOverrides()).map((row) => [row.key, row]));
  const items = CONTENT_DEFS
    .filter((def) => !prefix || def.key.startsWith(prefix))
    .map((def) => contentItem(def, overrides.get(def.key)));
  return json({ items });
}

async function adminContentPut(request: Request, deps: AccountDeps, actorId: string): Promise<Response> {
  const body = await readJson(request, 16_000);
  if (!body.ok) return body.response;
  const key = typeof body.value.key === 'string' ? body.value.key.trim() : '';
  const def = CONTENT_BY_KEY.get(key);
  if (!def) return fail('invalid', '没有这个内容键。', 400);
  if (typeof body.value.value !== 'string' || body.value.value.length > 4000) {
    return fail('invalid', '内容要是 4000 字以内的文本；传空字符串是恢复内置默认值。', 400);
  }
  const value = body.value.value;
  if (value.trim() === '') {
    await deps.store.deleteContentOverride(key);
    await audit(deps, actorId, 'content.revert', key, { key });
    return json({ item: contentItem(def, undefined) });
  }
  const row = { key, value, updatedBy: actorId, updatedAt: deps.now() };
  await deps.store.setContentOverride(row);
  await audit(deps, actorId, 'content.update', key, { key, preview: value.slice(0, 200) });
  return json({ item: contentItem(def, row) });
}

/**
 * 公开内容：无 key 回 { content: {键: 覆盖值} }（只含覆盖，前台盖到内置上；
 * 可带 prefix=lot. 只取一类）；带 key 回该键生效值（覆盖或内置默认）。
 * 覆盖表读不到（未迁移等）时回空覆盖/默认值，前台照常显示内置文案，不报错。
 */
async function publicContent(request: Request, deps: AccountDeps): Promise<Response> {
  const url = new URL(request.url);
  const key = url.searchParams.get('key');
  if (key) {
    const def = CONTENT_BY_KEY.get(key);
    if (!def) return fail('not_found', '没有这个内容键。', 404);
    let override: { value: string } | null = null;
    try {
      override = await deps.store.getContentOverride(key);
    } catch {
      logFailure('/api/content', 'content_read_failed');
    }
    return json({ key, value: override?.value ?? def.defaultValue, overridden: Boolean(override) });
  }
  const prefix = url.searchParams.get('prefix') ?? '';
  const content: Record<string, string> = {};
  try {
    for (const row of await deps.store.listContentOverrides()) {
      if (!CONTENT_BY_KEY.has(row.key)) continue;
      if (prefix && !row.key.startsWith(prefix)) continue;
      content[row.key] = row.value;
    }
  } catch {
    logFailure('/api/content', 'content_read_failed');
  }
  return json({ content });
}

async function adminAuditList(request: Request, deps: AccountDeps): Promise<Response> {
  const { page, pageSize } = pageParams(new URL(request.url));
  const { entries, total } = await deps.store.listAudit(pageSize, (page - 1) * pageSize);
  const labels = new Map<string, string>();
  for (const row of entries) {
    for (const id of [row.actorId, row.target]) {
      if (labels.has(id)) continue;
      const user = await deps.store.findUserById(id);
      labels.set(id, user ? (user.username || user.email || user.phone || user.displayName) : id);
    }
  }
  return json({
    entries: entries.map((row) => {
      let detail: unknown = row.detail;
      try { detail = JSON.parse(row.detail) as unknown; } catch { /* 旧行不是 JSON 就原样回 */ }
      return {
        id: row.id,
        actorId: row.actorId,
        actorLabel: labels.get(row.actorId) ?? row.actorId,
        action: row.action,
        target: row.target,
        targetLabel: labels.get(row.target) ?? row.target,
        detail,
        createdAt: row.createdAt,
      };
    }),
    total,
    page,
    pageSize,
  });
}

async function readCharts(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const raw = await deps.store.loadCharts(auth.user.id);
  if (!raw) return json({ profiles: [], activeId: null });
  try {
    const parsed = JSON.parse(raw) as { profiles?: unknown; activeId?: unknown };
    return json({
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      activeId: typeof parsed.activeId === 'string' ? parsed.activeId : null,
    });
  } catch {
    return json({ profiles: [], activeId: null });
  }
}

async function writeCharts(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const body = await readJson(request, 200_000);
  if (!body.ok) return body.response;
  if (!Array.isArray(body.value.profiles) || body.value.profiles.length > 40) return fail('invalid', '命例需要是不超过 40 条的列表。', 400);
  const activeId = typeof body.value.activeId === 'string' ? body.value.activeId : null;
  await deps.store.saveCharts(auth.user.id, JSON.stringify({ profiles: body.value.profiles, activeId }), deps.now());
  return json({ ok: true });
}
