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

const COOKIE = 'kx_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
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
  /** 未提供时，短信接口返回 501，不登录，也不在页面上显示验证码。 */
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
    if (method === 'POST' && !sameOrigin(request)) return fail('forbidden', '跨站提交已拒绝。', 403);

    if (method === 'GET' && path === '/api/auth/session') {
      const user = await currentUser(request, deps);
      return json({ user: user ? await publicUser(deps.store, user) : null });
    }

    if (method === 'POST' && path === '/api/auth/register') return register(request, deps);
    if (method === 'POST' && path === '/api/auth/login') return login(request, deps);
    if (method === 'POST' && path === '/api/auth/otp/request') return requestOtp(request, deps);
    if (method === 'POST' && path === '/api/auth/otp/verify') return verifyOtp(request, deps);
    if (method === 'POST' && path === '/api/auth/sms/request') return requestSms(request, deps);
    if (method === 'POST' && path === '/api/auth/sms/verify') return verifySms(request, deps);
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
    if (method === 'GET' && path === '/api/recharge/orders') return listOrders(request, deps);
    if (method === 'POST' && path === '/api/recharge/webhook') return webhook(request, deps);
    if (method === 'GET' && path === '/api/charts') return readCharts(request, deps);
    if (method === 'PUT' && path === '/api/charts') return writeCharts(request, deps);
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
  const phone = body.value.phone == null || body.value.phone === '' ? null : normalizePhone(body.value.phone);
  if (body.value.email && !email) return fail('invalid', '邮箱格式不对。', 400);
  if (body.value.phone && !phone) return fail('invalid', '请填写 11 位大陆手机号。本站不发送短信验证码。', 400);
  if (!email && !phone) return fail('invalid', '请填写邮箱或手机号。', 400);
  const password = cleanPassword(body.value.password);
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  const displayName = cleanText(body.value.displayName, 5);
  if (!displayName) return fail('invalid', '怎么称呼请写 1 到 16 个字。', 400);
  const invite = typeof body.value.invite === 'string' ? body.value.invite.trim().toUpperCase() : '';
  if (invite && !/^[A-Z0-9]{8}$/.test(invite)) return fail('invalid', '引介码是 8 位。', 400);

  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    phone,
    passwordHash: await hashPassword(password, deps.iterations),
    displayName,
    createdAt: deps.now(),
    invitedBy: null,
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

async function ledger(request: Request, deps: AccountDeps): Promise<Response> {
  const auth = await requireUser(request, deps);
  if (!auth.ok) return auth.response;
  const entries = await deps.store.listLedger(auth.user.id, 30);
  return json({ balance: await deps.store.balanceOf(auth.user.id), entries });
}

async function leaderboard(deps: AccountDeps): Promise<Response> {
  const rows = await deps.store.listOfferings(50);
  return json({
    offerings: rows.map((row, index) => ({
      id: row.id,
      rank: index + 1,
      name: row.boardName === 'nick' ? row.displayName : maskName(row.displayName),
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
  const saved = await deps.store.takeOtp(email, deps.now());
  const expected = bytesFromHex(saved?.codeHash ?? '');
  const actual = bytesFromHex(await sha256Hex(`${deps.pepper}|${email}|${code}`));
  if (!saved || !expected || !actual || !timingSafeEqual(expected, actual)) return fail('unauthorized', '验证码不对或已经过期。', 401);
  let user = await deps.store.findUserByEmail(email);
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
  const key = await clientKey(request, deps.pepper, 'sms');
  if (!(await deps.store.rateLimit(key, 5, WINDOW_MS, deps.now()))) return fail('rate_limited', '短信要得太勤，请稍后再试。', 429);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const phone = normalizePhone(body.value.phone);
  if (!phone) return fail('invalid', '请填写 11 位大陆手机号。', 400);
  if (!deps.sendSms) return fail('sms_unconfigured', '短信尚未接通。这次没有发出验证码，也没有登录。', 501);
  const code = String((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 1000000).padStart(6, '0');
  await deps.store.saveOtp(`sms:${phone}`, await sha256Hex(`${deps.pepper}|sms|${phone}|${code}`), deps.now() + 10 * 60 * 1000);
  const sent = await deps.sendSms(phone, code).catch(() => false);
  if (!sent) return fail('sms_unconfigured', '短信没有发出。', 502);
  return json({ sent: true });
}

async function verifySms(request: Request, deps: AccountDeps): Promise<Response> {
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const phone = normalizePhone(body.value.phone);
  const code = typeof body.value.code === 'string' ? body.value.code.trim() : '';
  if (!phone || !/^\d{6}$/.test(code)) return fail('invalid', '请填写手机号和 6 位验证码。', 400);
  const saved = await deps.store.takeOtp(`sms:${phone}`, deps.now());
  const expected = bytesFromHex(saved?.codeHash ?? '');
  const actual = bytesFromHex(await sha256Hex(`${deps.pepper}|sms|${phone}|${code}`));
  if (!saved || !expected || !actual || !timingSafeEqual(expected, actual)) return fail('unauthorized', '验证码不对或已经过期。', 401);
  let user = await deps.store.findUserByPhone(phone);
  if (!user) {
    user = {
      id: crypto.randomUUID(),
      email: null,
      phone,
      passwordHash: '',
      displayName: cleanText(body.value.displayName, 5) ?? '新读者',
      createdAt: deps.now(),
      invitedBy: null,
    };
    const inserted = await deps.store.insertUser(user);
    if (inserted === 'conflict') return fail('conflict', '这个手机号已经注册。', 409);
    await grantStarter(deps, user.id);
  }
  const headers = await openSession(user.id, request, deps);
  return json({ user: await publicUser(deps.store, user) }, 200, headers);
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
  if (method === 'POST' && path === '/api/admin/users') return adminCreateUser(request, deps);
  if (method === 'GET' && path === '/api/admin/log') return adminLog(deps);
  const userPath = /^\/api\/admin\/users\/([0-9a-f-]{36})\/(adjust|password|status)$/.exec(path);
  if (userPath && method === 'POST') {
    const id = userPath[1] ?? '';
    const action = userPath[2];
    if (action === 'adjust') return adminAdjust(request, deps, auth.user.id, id);
    if (action === 'password') return adminResetPassword(request, deps, id);
    return adminSetStatus(request, deps, id);
  }
  return fail('not_found', '没有这个管理接口。', 404);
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
  };
  const inserted = await deps.store.insertUser(user);
  if (inserted === 'conflict') return fail('conflict', '这个用户名已经注册。', 409);
  return json({ user: await publicUser(deps.store, user) }, 201);
}

async function adminUsers(request: Request, deps: AccountDeps): Promise<Response> {
  const query = new URL(request.url).searchParams.get('q') ?? '';
  const users = await deps.store.searchUsers(query);
  const listed = await Promise.all(users.map(async (user) => ({
    ...(await publicUser(deps.store, user)),
    disabled: Boolean(user.disabled),
    username: user.username ?? null,
  })));
  return json({ users: listed });
}

async function adminCreateUser(request: Request, deps: AccountDeps): Promise<Response> {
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
  };
  const inserted = await deps.store.insertUser(user);
  if (inserted === 'conflict') return fail('conflict', '这个邮箱、手机号或用户名已经注册。', 409);
  if (balance !== 0 && note) {
    await deps.store.recordAdjustment({
      id: crypto.randomUUID(),
      ledgerId: crypto.randomUUID(),
      userId: user.id,
      actorId: (await currentUser(request, deps))?.id ?? user.id,
      delta: balance,
      note,
      now: deps.now(),
    });
  }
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
  return json({ balance: await deps.store.balanceOf(userId) });
}

async function adminResetPassword(request: Request, deps: AccountDeps, userId: string): Promise<Response> {
  const user = await deps.store.findUserById(userId);
  if (!user) return fail('not_found', '没有这个用户。', 404);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  const password = cleanPassword(body.value.password);
  if (!password) return fail('invalid', '密码需要 8 到 72 位。', 400);
  await deps.store.updateUser(userId, { passwordHash: await hashPassword(password, deps.iterations) });
  await deps.store.deleteUserSessions(userId);
  return json({ ok: true });
}

async function adminSetStatus(request: Request, deps: AccountDeps, userId: string): Promise<Response> {
  const user = await deps.store.findUserById(userId);
  if (!user) return fail('not_found', '没有这个用户。', 404);
  const body = await readJson(request);
  if (!body.ok) return body.response;
  if (typeof body.value.disabled !== 'boolean') return fail('invalid', '请说明是停用还是启用。', 400);
  if (user.role === 'admin' && body.value.disabled && await deps.store.countAdmins() < 2) {
    return fail('conflict', '不能停用最后一位管理员。', 409);
  }
  await deps.store.updateUser(userId, { disabled: body.value.disabled });
  if (body.value.disabled) await deps.store.deleteUserSessions(userId);
  return json({ disabled: body.value.disabled });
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
