import { isLampProduct, maskName, productById, spendShareCredits } from './account-model.ts';

export type UserRow = {
  id: string;
  email: string | null;
  phone: string | null;
  username?: string | null;
  passwordHash: string;
  displayName: string;
  createdAt: number;
  invitedBy: string | null;
  boardName?: 'mask' | 'nick';
  role?: 'user' | 'admin';
  disabled?: boolean;
  /** 手机号是否经过短信验证码核验。未验证的号码不能用于短信登录。 */
  phoneVerified?: boolean;
};

export type SessionRow = {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
};

export type InviteRow = {
  code: string;
  inviterId: string;
  usesLeft: number;
  createdAt: number;
};

export type LedgerReason = 'invite_in' | 'invite_out' | 'invite_spend' | 'offering' | 'signup' | 'checkin' | 'hold' | 'hold_release' | 'topup' | 'recharge' | 'adjust';

export type LedgerRow = {
  id: string;
  userId: string;
  delta: number;
  reason: LedgerReason;
  ref: string | null;
  createdAt: number;
};

export type OfferingRow = {
  id: string;
  userId: string;
  displayName: string;
  title: string;
  body: string;
  spend: number;
  likes: number;
  totalSpend: number;
  createdAt: number;
  boardName?: 'mask' | 'nick';
};

export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'expired';

export type OrderRow = {
  id: string;
  userId: string;
  sku: string;
  amountCents: number;
  points: number;
  status: OrderStatus;
  provider: string | null;
  providerRef: string | null;
  createdAt: number;
  productId: string;
  cashCents: number;
  creditUsed: number;
  couponOffCents: number;
  meta: string;
  expiresAt: number;
};

export type GrantInviteInput = {
  code: string;
  userId: string;
  inviterDelta: number;
  inviteeDelta: number;
  now: number;
  inviterLedgerId: string;
  inviteeLedgerId: string;
};

export type CreateOfferingInput = {
  ledgerId: string;
  offeringId: string;
  userId: string;
  title: string;
  body: string;
  spend: number;
  now: number;
};

export type CouponRow = {
  id: string;
  userId: string;
  name: string;
  offCents: number;
  expiresAt?: number | null;
  status: 'open' | 'held' | 'used';
  orderId: string | null;
};

export interface AccountStore {
  findUserByEmail(email: string): Promise<UserRow | null>;
  findUserByPhone(phone: string): Promise<UserRow | null>;
  findUserById(id: string): Promise<UserRow | null>;
  insertUser(user: UserRow): Promise<'ok' | 'conflict'>;
  insertSession(row: SessionRow): Promise<void>;
  findSession(id: string, now: number): Promise<SessionRow | null>;
  deleteSession(id: string): Promise<void>;
  balanceOf(userId: string): Promise<number>;
  /** 象筹来源构成：充值入账 / 后台调整 / 赠送签到 / 已消耗，分开记。userId 省略为全站。 */
  creditsBySource(userId?: string): Promise<CreditsBySource>;
  listLedger(userId: string, limit: number): Promise<LedgerRow[]>;
  insertInvite(row: InviteRow, maxInvites: number): Promise<boolean>;
  findInvite(code: string): Promise<InviteRow | null>;
  listInvites(inviterId: string): Promise<InviteRow[]>;
  grantInvite(input: GrantInviteInput): Promise<'ok' | 'rejected'>;
  createOffering(input: CreateOfferingInput): Promise<boolean>;
  listOfferings(limit: number): Promise<OfferingRow[]>;
  listPublicHonors(limit: number): Promise<Array<{ id: string; name: string; amountCents: number }>>;
  totalOfferingSpend(userId: string): Promise<number>;
  toggleLike(offeringId: string, userId: string): Promise<{ likes: number; liked: boolean } | null>;
  insertOrder(row: OrderRow): Promise<void>;
  listOrders(userId: string): Promise<OrderRow[]>;
  findOrder(id: string): Promise<OrderRow | null>;
  settleOrder(input: { orderId: string; providerRef: string; ledgerId: string; now: number }): Promise<'settled' | 'missing' | 'not_pending'>;
  /** 象筹全额付清一盏新灯：扣筹、订单记已付、写案上神龛，一步完成；不够筹什么都不落。 */
  createCreditPaidLampOrder(input: { order: OrderRow; ledgerId: string; spend: number; now: number }): Promise<'paid' | 'insufficient'>;
  /** 已有待支付灯单用象筹补付剩余金额，付清后写案上神龛。 */
  payPendingLampOrderWithCredits(input: { orderId: string; userId: string; ledgerId: string; now: number }): Promise<'paid' | 'insufficient' | 'not_found' | 'not_pending'>;
  /** 把已付清但还没写案的灯单补上神龛（一单一条，重复调用不重复）。 */
  syncPaidLampOfferings(): Promise<void>;
  rateLimit(key: string, limit: number, windowMs: number, now: number): Promise<boolean>;
  postLedger(entry: LedgerRow, minBalance: number | null): Promise<boolean>;
  ensureCoupon(userId: string, name: string, offCents: number, expiresAt?: number): Promise<void>;
  listCoupons(userId: string): Promise<CouponRow[]>;
  holdCoupon(userId: string, couponId: string, orderId: string): Promise<boolean>;
  releaseOrderCoupon(orderId: string): Promise<void>;
  consumeOrderCoupon(orderId: string): Promise<void>;
  checkin(userId: string, day: string): Promise<'ok' | 'already'>;
  addEntitlement(userId: string, kind: string, delta: number): Promise<number>;
  entitlement(userId: string, kind: string): Promise<number>;
  useEntitlement(userId: string, kind: string): Promise<boolean>;
  saveOtp(email: string, codeHash: string, expiresAt: number): Promise<void>;
  takeOtp(email: string, now: number): Promise<{ codeHash: string } | null>;
  /** 只读取未过期验证码，不删除。错码可在有效期内再试。 */
  peekOtp(email: string, now: number): Promise<{ codeHash: string; attempts: number } | null>;
  /** 记一次失败；达到上限后删除验证码。 */
  failOtp(email: string, maxAttempts: number): Promise<void>;
  deleteOtp(email: string): Promise<void>;
  /** 把手机号绑到该用户（可换绑自己的旧号）；号已被别人占用回 conflict，不改动。 */
  bindPhone(userId: string, phone: string): Promise<'ok' | 'conflict'>;
  /** 清掉未验证占用的手机号，让真正机主可以验证绑定。 */
  clearUnverifiedPhone(userId: string): Promise<void>;
  updateUser(id: string, patch: Partial<Pick<UserRow, 'displayName' | 'email' | 'phone' | 'username' | 'passwordHash' | 'invitedBy' | 'boardName' | 'role' | 'disabled' | 'phoneVerified'>>): Promise<void>;
  expireOrders(now: number): Promise<void>;
  findUserByUsername(username: string): Promise<UserRow | null>;
  searchUsers(query: string): Promise<UserRow[]>;
  countAdmins(): Promise<number>;
  deleteUserSessions(userId: string): Promise<void>;
  loadCharts(userId: string): Promise<string | null>;
  saveCharts(userId: string, payload: string, now: number): Promise<void>;
  listActivity(limit: number): Promise<ActivityRow[]>;
  recordAdjustment(input: { id: string; ledgerId: string; userId: string; actorId: string; delta: number; note: string; now: number }): Promise<boolean>;
  // ---- 后台/admin（migration 0006）----
  listAdminOrders(filter: AdminOrderFilter): Promise<{ orders: AdminOrderRow[]; total: number }>;
  adminStats(input: AdminStatsInput): Promise<AdminStats>;
  listContentOverrides(): Promise<ContentOverrideRow[]>;
  getContentOverride(key: string): Promise<ContentOverrideRow | null>;
  setContentOverride(row: ContentOverrideRow): Promise<void>;
  deleteContentOverride(key: string): Promise<void>;
  recordAudit(row: AuditRow): Promise<void>;
  listAudit(limit: number, offset: number): Promise<{ entries: AuditRow[]; total: number }>;
}

export type ActivityRow = {
  id: string;
  kind: 'recharge' | 'adjust';
  userId: string;
  actorId: string;
  amount: number;
  note: string;
  createdAt: number;
};

/** 后台订单筛选。from 含、toExclusive 不含（毫秒）；user 匹配 id 精确或用户名/邮箱/手机/称呼包含。 */
export type AdminOrderFilter = {
  user?: string;
  status?: string;
  from?: number | null;
  toExclusive?: number | null;
  limit: number;
  offset: number;
};

export type AdminOrderRow = {
  id: string;
  userId: string;
  userLabel: string;
  /** 实付现金分（cash_cents，旧单为空时退 amount_cents）。象筹付清时为 0。 */
  amountCents: number;
  /** 订单总额分。 */
  totalCents: number;
  cashCents: number;
  creditUsed: number;
  provider: string | null;
  status: string;
  createdAt: number;
  /** 备注：orders.meta，为空退产品 id/sku。 */
  note: string;
};

export type AdminStatsInput = {
  /** 上海自然日窗口起点（毫秒）：today=今日 0 点，d7=含今日近 7 天，d30=含今日近 30 天。 */
  todayStart: number;
  d7Start: number;
  d30Start: number;
  /** 与上面三个窗口对应的上海日期串（YYYY-MM-DD），给 checkins.day 用。 */
  todayDay: string;
  d7Day: string;
  d30Day: string;
  /** 近 30 个上海自然日，旧→新。 */
  days: Array<{ day: string; start: number; end: number }>;
};

export type CreditsBySource = {
  /** 现金充值入账（topup/recharge）。 */
  recharge: number;
  /** 后台调整净额（adjust，可为负）。 */
  adjust: number;
  /** 赠送/签到/邀请（signup/checkin/invite_*）。 */
  grant: number;
  /** 已消耗（offering/hold 扣减减 hold_release 退回）。 */
  spent: number;
};

export type AdminStats = {
  totalUsers: number;
  newUsers: { today: number; d7: number; d30: number };
  activeUsers: { today: number; d7: number; d30: number };
  /** 现金收入（分）：只算已付订单实付现金，象筹付清不计。 */
  revenueCents: { today: number; d7: number; d30: number };
  /** 象筹消耗：已付订单 credit_used + 非灯单献案 spend，与现金收入分开。 */
  creditsSpent: { today: number; d7: number; d30: number };
  /** 全站象筹来源构成（累计），充值与后台调整分开。 */
  creditsBySource: CreditsBySource;
  trend30: Array<{ day: string; newUsers: number; revenueCents: number }>;
};

export type ContentOverrideRow = {
  key: string;
  value: string;
  updatedBy: string;
  updatedAt: number;
};

export type AuditRow = {
  id: string;
  actorId: string;
  action: string;
  target: string;
  /** JSON 字符串；绝不放密码等秘密。 */
  detail: string;
  createdAt: number;
};

type Rate = { count: number; windowStart: number };

/** 单进程内存实现，供测试和规则核对。线上用 D1，语句在 account-sql.ts。 */
export function createMemoryStore(): AccountStore {
  const users = new Map<string, UserRow>();
  const sessions = new Map<string, SessionRow>();
  const invites = new Map<string, InviteRow>();
  const redemptions: { code: string; userId: string; createdAt: number }[] = [];
  const ledger: LedgerRow[] = [];
  const offerings: { id: string; userId: string; title: string; body: string; spend: number; createdAt: number }[] = [];
  const likes = new Set<string>();
  const orders = new Map<string, OrderRow>();
  const rates = new Map<string, Rate>();
  const coupons = new Map<string, CouponRow>();
  const entitlements = new Map<string, number>();
  const checkins = new Set<string>();
  const otps = new Map<string, { codeHash: string; expiresAt: number; attempts: number }>();
  const charts = new Map<string, { payload: string; updatedAt: number }>();
  const adjustments: ActivityRow[] = [];
  const contentOverrides = new Map<string, ContentOverrideRow>();
  const auditLog: AuditRow[] = [];

  function balanceOfSync(userId: string) {
    return ledger.filter((row) => row.userId === userId).reduce((sum, row) => sum + row.delta, 0);
  }
  function creditsBySourceSync(userId?: string): CreditsBySource {
    const out = { recharge: 0, adjust: 0, grant: 0, spent: 0 };
    for (const row of ledger) {
      if (userId && row.userId !== userId) continue;
      if (row.reason === 'topup' || row.reason === 'recharge') out.recharge += row.delta;
      else if (row.reason === 'adjust') out.adjust += row.delta;
      else if (['signup', 'checkin', 'invite_in', 'invite_out', 'invite_spend'].includes(row.reason)) out.grant += row.delta;
      else if (row.reason === 'offering' || row.reason === 'hold' || row.reason === 'hold_release') out.spent -= row.delta;
    }
    return out;
  }

  function likesOf(offeringId: string) {
    let count = 0;
    for (const key of likes) if (key.startsWith(`${offeringId}:`)) count += 1;
    return count;
  }

  function toOffering(row: (typeof offerings)[number]): OfferingRow {
    const user = users.get(row.userId);
    const totalSpend = offerings.filter((item) => item.userId === row.userId).reduce((sum, item) => sum + item.spend, 0);
    const anonymous = row.body.startsWith('匿名');
    return {
      id: row.id,
      userId: row.userId,
      displayName: anonymous ? '匿名' : (user?.displayName ?? '匿名'),
      title: row.title,
      body: row.body,
      spend: row.spend,
      likes: likesOf(row.id),
      totalSpend,
      createdAt: row.createdAt,
      boardName: !anonymous && user?.boardName === 'nick' ? 'nick' : 'mask',
    };
  }

  function lampOfferingOf(order: OrderRow) {
    return {
      id: order.id,
      userId: order.userId,
      title: productById(order.productId || order.sku)?.name ?? '祈福灯',
      body: order.meta || '祈福',
      spend: order.creditUsed + order.cashCents,
      createdAt: order.createdAt,
    };
  }

  function syncPaidLampOfferingsSync() {
    for (const order of orders.values()) {
      if (order.status !== 'paid' || !isLampProduct(order.productId || order.sku)) continue;
      if (offerings.some((item) => item.id === order.id)) continue;
      offerings.push(lampOfferingOf(order));
    }
  }

  return {
    async findUserByEmail(email) {
      for (const user of users.values()) if (user.email === email) return user;
      return null;
    },
    async findUserByPhone(phone) {
      for (const user of users.values()) if (user.phone === phone) return user;
      return null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async insertUser(user) {
      for (const existing of users.values()) {
        if ((user.email && existing.email === user.email) || (user.phone && existing.phone === user.phone) || (user.username && existing.username === user.username)) return 'conflict';
      }
      users.set(user.id, {
        ...user,
        username: user.username ?? null,
        invitedBy: user.invitedBy ?? null,
        role: user.role === 'admin' ? 'admin' : 'user',
        disabled: Boolean(user.disabled),
        phoneVerified: Boolean(user.phoneVerified),
      });
      return 'ok';
    },
    async insertSession(row) {
      sessions.set(row.id, row);
    },
    async findSession(id, now) {
      const row = sessions.get(id);
      if (!row) return null;
      if (row.expiresAt <= now) {
        sessions.delete(id);
        return null;
      }
      return row;
    },
    async deleteSession(id) {
      sessions.delete(id);
    },
    async balanceOf(userId) {
      return balanceOfSync(userId);
    },
    async creditsBySource(userId) {
      return creditsBySourceSync(userId);
    },
    async listLedger(userId, limit) {
      return ledger.filter((row) => row.userId === userId).slice(-limit).reverse();
    },
    async insertInvite(row, maxInvites) {
      if (invites.has(row.code)) return false;
      const owned = [...invites.values()].filter((item) => item.inviterId === row.inviterId).length;
      if (owned >= maxInvites) return false;
      invites.set(row.code, { ...row });
      return true;
    },
    async findInvite(code) {
      const row = invites.get(code);
      return row ? { ...row } : null;
    },
    async listInvites(inviterId) {
      return [...invites.values()].filter((item) => item.inviterId === inviterId).map((item) => ({ ...item }));
    },
    async grantInvite(input) {
      // 与 INVITE_* SQL 同一套条件：用尽、自邀、一人一次，都不入账。
      const invite = invites.get(input.code);
      if (!invite || invite.usesLeft < 1 || invite.inviterId === input.userId) return 'rejected';
      if (redemptions.some((item) => item.userId === input.userId)) return 'rejected';
      invite.usesLeft -= 1;
      redemptions.push({ code: input.code, userId: input.userId, createdAt: input.now });
      const guest = users.get(input.userId);
      if (guest && !guest.invitedBy) guest.invitedBy = invite.inviterId;
      ledger.push(
        { id: input.inviteeLedgerId, userId: input.userId, delta: input.inviteeDelta, reason: 'invite_in', ref: input.code, createdAt: input.now },
        { id: input.inviterLedgerId, userId: invite.inviterId, delta: input.inviterDelta, reason: 'invite_out', ref: input.code, createdAt: input.now },
      );
      return 'ok';
    },
    async createOffering(input) {
      if (balanceOfSync(input.userId) < input.spend) return false;
      if (ledger.some((row) => row.id === input.ledgerId)) return false;
      ledger.push({
        id: input.ledgerId,
        userId: input.userId,
        delta: -input.spend,
        reason: 'offering',
        ref: input.offeringId,
        createdAt: input.now,
      });
      offerings.push({
        id: input.offeringId,
        userId: input.userId,
        title: input.title,
        body: input.body,
        spend: input.spend,
        createdAt: input.now,
      });
      return true;
    },
    async listOfferings(limit) {
      return offerings
        .map(toOffering)
        .sort((a, b) => b.spend - a.spend || b.likes - a.likes || a.createdAt - b.createdAt)
        .slice(0, limit);
    },
    async listPublicHonors(limit) {
      return [...orders.values()]
        .filter((row) => row.status === 'paid' && row.productId === 'honor-plaque')
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, limit)
        .map((row) => ({
          id: row.id,
          name: users.get(row.userId)?.boardName === 'nick'
            ? (users.get(row.userId)?.displayName ?? '匿名')
            : maskName(users.get(row.userId)?.displayName ?? '匿名'),
          amountCents: row.cashCents,
        }));
    },
    async totalOfferingSpend(userId) {
      return offerings.filter((item) => item.userId === userId).reduce((sum, item) => sum + item.spend, 0);
    },
    async toggleLike(offeringId, userId) {
      if (!offerings.some((item) => item.id === offeringId)) return null;
      const key = `${offeringId}:${userId}`;
      const liked = !likes.has(key);
      if (liked) likes.add(key);
      else likes.delete(key);
      return { likes: likesOf(offeringId), liked };
    },
    async insertOrder(row) {
      orders.set(row.id, { ...row, status: 'pending', provider: null, providerRef: null });
    },
    async listOrders(userId) {
      return [...orders.values()].filter((row) => row.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
    },
    async findOrder(id) {
      const row = orders.get(id);
      return row ? { ...row } : null;
    },
    async settleOrder(input) {
      const order = orders.get(input.orderId);
      if (!order) return 'missing';
      if (order.status !== 'pending') return 'not_pending';
      if (order.expiresAt && order.expiresAt <= input.now) return 'not_pending';
      order.status = 'paid';
      order.provider = 'webhook';
      order.providerRef = input.providerRef;
      const product = productById(order.productId || order.sku);
      if (product?.grant) {
        const key = `${order.userId}:${product.grant}`;
        entitlements.set(key, (entitlements.get(key) ?? 0) + 1);
      }
      if (product && product.credits > 0 && !ledger.some((row) => row.reason === 'topup' && row.ref === order.id)) {
        ledger.push({
          id: `topup:${order.id}`,
          userId: order.userId,
          delta: product.credits,
          reason: 'topup',
          ref: order.id,
          createdAt: input.now,
        });
      }
      const buyer = users.get(order.userId);
      const share = spendShareCredits(order.cashCents ?? 0);
      if (buyer?.invitedBy && share > 0 && !ledger.some((row) => row.reason === 'invite_spend' && row.ref === order.id)) {
        ledger.push({
          id: input.ledgerId,
          userId: buyer.invitedBy,
          delta: share,
          reason: 'invite_spend',
          ref: order.id,
          createdAt: input.now,
        });
      }
      for (const coupon of coupons.values()) {
        if (coupon.orderId === order.id && coupon.status === 'held') coupon.status = 'used';
      }
      return 'settled';
    },
    async createCreditPaidLampOrder(input) {
      if (orders.has(input.order.id) || ledger.some((row) => row.id === input.ledgerId)) return 'insufficient';
      if (balanceOfSync(input.order.userId) < input.spend) return 'insufficient';
      ledger.push({
        id: input.ledgerId, userId: input.order.userId, delta: -input.spend,
        reason: 'offering', ref: input.order.id, createdAt: input.now,
      });
      const order: OrderRow = {
        ...input.order, status: 'paid', provider: 'credits', providerRef: input.order.id,
        cashCents: 0, creditUsed: input.spend, couponOffCents: 0,
      };
      orders.set(order.id, order);
      if (!offerings.some((item) => item.id === order.id)) offerings.push(lampOfferingOf(order));
      const key = `${order.userId}:lamp`;
      entitlements.set(key, (entitlements.get(key) ?? 0) + 1);
      return 'paid';
    },
    async payPendingLampOrderWithCredits(input) {
      const order = orders.get(input.orderId);
      if (!order || order.userId !== input.userId || !isLampProduct(order.productId || order.sku)) return 'not_found';
      if (order.status !== 'pending') return 'not_pending';
      if (order.expiresAt && order.expiresAt <= input.now) return 'not_pending';
      const remaining = order.cashCents;
      if (balanceOfSync(input.userId) < remaining) return 'insufficient';
      if (remaining > 0) {
        if (ledger.some((row) => row.id === input.ledgerId)) return 'insufficient';
        ledger.push({
          id: input.ledgerId, userId: input.userId, delta: -remaining,
          reason: 'offering', ref: order.id, createdAt: input.now,
        });
      }
      order.creditUsed += remaining;
      order.cashCents = 0;
      order.status = 'paid';
      order.provider = 'credits';
      order.providerRef = order.id;
      if (!offerings.some((item) => item.id === order.id)) offerings.push(lampOfferingOf(order));
      const key = `${order.userId}:lamp`;
      entitlements.set(key, (entitlements.get(key) ?? 0) + 1);
      for (const coupon of coupons.values()) {
        if (coupon.orderId === order.id && coupon.status === 'held') coupon.status = 'used';
      }
      return 'paid';
    },
    async syncPaidLampOfferings() {
      syncPaidLampOfferingsSync();
    },
    async rateLimit(key, limit, windowMs, now) {
      const row = rates.get(key);
      if (!row || now - row.windowStart >= windowMs) {
        rates.set(key, { count: 1, windowStart: now });
        return true;
      }
      if (row.count >= limit) return false;
      row.count += 1;
      return true;
    },
    async postLedger(entry, minBalance) {
      if (ledger.some((row) => row.id === entry.id)) return false;
      if (minBalance != null && balanceOfSync(entry.userId) < minBalance) return false;
      ledger.push(entry);
      return true;
    },
    async ensureCoupon(userId, name, offCents, expiresAt) {
      if ([...coupons.values()].some((item) => item.userId === userId && item.name === name)) return;
      const id = crypto.randomUUID();
      coupons.set(id, { id, userId, name, offCents, status: 'open', orderId: null, expiresAt: expiresAt ?? null });
    },
    async listCoupons(userId) {
      return [...coupons.values()].filter((item) => item.userId === userId).map((item) => ({ ...item }));
    },
    async holdCoupon(userId, couponId, orderId) {
      const coupon = coupons.get(couponId);
      if (!coupon || coupon.userId !== userId || coupon.status !== 'open') return false;
      coupon.status = 'held';
      coupon.orderId = orderId;
      return true;
    },
    async releaseOrderCoupon(orderId) {
      for (const coupon of coupons.values()) {
        if (coupon.orderId === orderId && coupon.status === 'held') {
          coupon.status = 'open';
          coupon.orderId = null;
        }
      }
    },
    async consumeOrderCoupon(orderId) {
      for (const coupon of coupons.values()) {
        if (coupon.orderId === orderId && coupon.status === 'held') coupon.status = 'used';
      }
    },
    async checkin(userId, day) {
      const key = `${userId}:${day}`;
      if (checkins.has(key)) return 'already';
      checkins.add(key);
      return 'ok';
    },
    async addEntitlement(userId, kind, delta) {
      const key = `${userId}:${kind}`;
      const next = (entitlements.get(key) ?? 0) + delta;
      entitlements.set(key, next);
      return next;
    },
    async entitlement(userId, kind) {
      return entitlements.get(`${userId}:${kind}`) ?? 0;
    },
    async useEntitlement(userId, kind) {
      const key = `${userId}:${kind}`;
      const left = entitlements.get(key) ?? 0;
      if (left < 1) return false;
      entitlements.set(key, left - 1);
      return true;
    },
    async saveOtp(email, codeHash, expiresAt) {
      otps.set(email, { codeHash, expiresAt, attempts: 0 });
    },
    async takeOtp(email, now) {
      const row = otps.get(email);
      if (!row || row.expiresAt <= now) {
        otps.delete(email);
        return null;
      }
      otps.delete(email);
      return { codeHash: row.codeHash };
    },
    async peekOtp(email, now) {
      const row = otps.get(email);
      if (!row || row.expiresAt <= now) {
        otps.delete(email);
        return null;
      }
      return { codeHash: row.codeHash, attempts: row.attempts };
    },
    async failOtp(email, maxAttempts) {
      const row = otps.get(email);
      if (!row) return;
      row.attempts += 1;
      if (row.attempts >= maxAttempts) otps.delete(email);
    },
    async deleteOtp(email) {
      otps.delete(email);
    },
    async bindPhone(userId, phone) {
      const user = users.get(userId);
      if (!user) return 'conflict';
      for (const existing of users.values()) {
        if (existing.id !== userId && existing.phone === phone) {
          if (existing.phoneVerified) return 'conflict';
          existing.phone = null;
          existing.phoneVerified = false;
        }
      }
      user.phone = phone;
      user.phoneVerified = true;
      return 'ok';
    },
    async clearUnverifiedPhone(userId) {
      const user = users.get(userId);
      if (!user || user.phoneVerified) return;
      user.phone = null;
      user.phoneVerified = false;
    },
    async updateUser(id, patch) {
      const user = users.get(id);
      if (!user) return;
      Object.assign(user, patch);
    },
    async findUserByUsername(username) {
      for (const user of users.values()) if (user.username === username) return user;
      return null;
    },
    async searchUsers(query) {
      const q = query.trim().toLowerCase();
      const rows = [...users.values()].filter((user) => {
        if (!q) return true;
        return user.id === query.trim()
          || (user.email ?? '').toLowerCase().includes(q)
          || (user.phone ?? '').includes(query.trim())
          || (user.username ?? '').toLowerCase().includes(q);
      });
      return rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 50);
    },
    async countAdmins() {
      let count = 0;
      for (const user of users.values()) if (user.role === 'admin' && !user.disabled) count += 1;
      return count;
    },
    async deleteUserSessions(userId) {
      for (const [id, row] of sessions) if (row.userId === userId) sessions.delete(id);
    },
    async loadCharts(userId) {
      return charts.get(userId)?.payload ?? null;
    },
    async saveCharts(userId, payload, now) {
      charts.set(userId, { payload, updatedAt: now });
    },
    async recordAdjustment(input) {
      if (ledger.some((row) => row.id === input.ledgerId) || adjustments.some((row) => row.id === input.id)) return false;
      ledger.push({ id: input.ledgerId, userId: input.userId, delta: input.delta, reason: 'adjust', ref: input.id, createdAt: input.now });
      adjustments.push({ id: input.id, kind: 'adjust', userId: input.userId, actorId: input.actorId, amount: input.delta, note: input.note, createdAt: input.now });
      return true;
    },
    async listActivity(limit) {
      const paid = [...orders.values()].filter((row) => row.status === 'paid').map((row) => ({
        id: row.id,
        kind: 'recharge' as const,
        userId: row.userId,
        actorId: row.userId,
        amount: row.cashCents ?? row.amountCents,
        note: row.meta || row.productId || row.sku,
        createdAt: row.createdAt,
      }));
      return [...adjustments, ...paid].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
    },
    async listAdminOrders(filter) {
      const q = (filter.user ?? '').trim().toLowerCase();
      const rows = [...orders.values()]
        .filter((row) => {
          if (filter.status && row.status !== filter.status) return false;
          if (filter.from != null && row.createdAt < filter.from) return false;
          if (filter.toExclusive != null && row.createdAt >= filter.toExclusive) return false;
          if (!q) return true;
          const user = users.get(row.userId);
          return row.userId === filter.user?.trim()
            || (user?.username ?? '').toLowerCase().includes(q)
            || (user?.email ?? '').toLowerCase().includes(q)
            || (user?.phone ?? '').includes(q)
            || (user?.displayName ?? '').toLowerCase().includes(q);
        })
        .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
      const page = rows.slice(filter.offset, filter.offset + filter.limit).map((row): AdminOrderRow => {
        const user = users.get(row.userId);
        return {
          id: row.id,
          userId: row.userId,
          userLabel: user ? (user.username || user.email || user.phone || user.displayName) : row.userId,
          amountCents: row.cashCents ?? row.amountCents,
          totalCents: row.amountCents,
          cashCents: row.cashCents ?? row.amountCents,
          creditUsed: row.creditUsed ?? 0,
          provider: row.provider ?? null,
          status: row.status,
          createdAt: row.createdAt,
          note: row.meta || row.productId || row.sku,
        };
      });
      return { orders: page, total: rows.length };
    },
    async adminStats(input) {
      // 活跃口径：窗口内有 ledger 流水（签到/消费/充值/调整等都落流水）或 checkins 签到记录的去重用户。
      // sessions 只有 expires_at 没有创建时间，推不出登录时刻，故不拿它算活跃。
      // 收入口径：status='paid' 订单的实付现金分，按订单 created_at 归日（表里没有 paid_at）。
      const allUsers = [...users.values()];
      const paid = [...orders.values()].filter((row) => row.status === 'paid');
      const newSince = (start: number) => allUsers.filter((user) => user.createdAt >= start).length;
      const revenueSince = (start: number) => paid
        .filter((row) => row.createdAt >= start)
        .reduce((sum, row) => sum + (row.cashCents ?? row.amountCents), 0);
      const creditsSpentSince = (start: number) =>
        paid.filter((row) => row.createdAt >= start).reduce((sum, row) => sum + (row.creditUsed ?? 0), 0)
        + offerings
          .filter((row) => row.createdAt >= start && !orders.has(row.id))
          .reduce((sum, row) => sum + row.spend, 0);
      const activeSince = (start: number, dayFrom: string) => {
        const ids = new Set<string>();
        for (const row of ledger) if (row.createdAt >= start) ids.add(row.userId);
        for (const key of checkins) {
          const cut = key.lastIndexOf(':');
          if (key.slice(cut + 1) >= dayFrom) ids.add(key.slice(0, cut));
        }
        return ids.size;
      };
      return {
        totalUsers: allUsers.length,
        newUsers: { today: newSince(input.todayStart), d7: newSince(input.d7Start), d30: newSince(input.d30Start) },
        activeUsers: {
          today: activeSince(input.todayStart, input.todayDay),
          d7: activeSince(input.d7Start, input.d7Day),
          d30: activeSince(input.d30Start, input.d30Day),
        },
        revenueCents: { today: revenueSince(input.todayStart), d7: revenueSince(input.d7Start), d30: revenueSince(input.d30Start) },
        creditsSpent: { today: creditsSpentSince(input.todayStart), d7: creditsSpentSince(input.d7Start), d30: creditsSpentSince(input.d30Start) },
        creditsBySource: creditsBySourceSync(),
        trend30: input.days.map(({ day, start, end }) => ({
          day,
          newUsers: allUsers.filter((user) => user.createdAt >= start && user.createdAt < end).length,
          revenueCents: paid
            .filter((row) => row.createdAt >= start && row.createdAt < end)
            .reduce((sum, row) => sum + (row.cashCents ?? row.amountCents), 0),
        })),
      };
    },
    async listContentOverrides() {
      return [...contentOverrides.values()].map((row) => ({ ...row }));
    },
    async getContentOverride(key) {
      const row = contentOverrides.get(key);
      return row ? { ...row } : null;
    },
    async setContentOverride(row) {
      contentOverrides.set(row.key, { ...row });
    },
    async deleteContentOverride(key) {
      contentOverrides.delete(key);
    },
    async recordAudit(row) {
      auditLog.push({ ...row });
    },
    async listAudit(limit, offset) {
      const rows = [...auditLog].sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
      return { entries: rows.slice(offset, offset + limit).map((row) => ({ ...row })), total: rows.length };
    },
    async expireOrders(now) {
      for (const order of orders.values()) {
        if (order.status !== 'pending' || !order.expiresAt || order.expiresAt > now) continue;
        order.status = 'expired';
        if (order.creditUsed > 0 && !ledger.some((row) => row.reason === 'hold_release' && row.ref === order.id)) {
          ledger.push({
            id: crypto.randomUUID(),
            userId: order.userId,
            delta: order.creditUsed,
            reason: 'hold_release',
            ref: order.id,
            createdAt: now,
          });
        }
        for (const coupon of coupons.values()) {
          if (coupon.orderId === order.id && coupon.status === 'held') {
            coupon.status = 'open';
            coupon.orderId = null;
          }
        }
      }
    },
  };
}
