import { maskName, productById, spendShareCredits } from './account-model.ts';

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
  updateUser(id: string, patch: Partial<Pick<UserRow, 'displayName' | 'email' | 'phone' | 'username' | 'passwordHash' | 'invitedBy' | 'boardName' | 'role' | 'disabled'>>): Promise<void>;
  expireOrders(now: number): Promise<void>;
  findUserByUsername(username: string): Promise<UserRow | null>;
  searchUsers(query: string): Promise<UserRow[]>;
  countAdmins(): Promise<number>;
  deleteUserSessions(userId: string): Promise<void>;
  loadCharts(userId: string): Promise<string | null>;
  saveCharts(userId: string, payload: string, now: number): Promise<void>;
  listActivity(limit: number): Promise<ActivityRow[]>;
  recordAdjustment(input: { id: string; ledgerId: string; userId: string; actorId: string; delta: number; note: string; now: number }): Promise<boolean>;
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
  const otps = new Map<string, { codeHash: string; expiresAt: number }>();
  const charts = new Map<string, { payload: string; updatedAt: number }>();
  const adjustments: ActivityRow[] = [];

  function balanceOfSync(userId: string) {
    return ledger.filter((row) => row.userId === userId).reduce((sum, row) => sum + row.delta, 0);
  }

  function likesOf(offeringId: string) {
    let count = 0;
    for (const key of likes) if (key.startsWith(`${offeringId}:`)) count += 1;
    return count;
  }

  function toOffering(row: (typeof offerings)[number]): OfferingRow {
    const user = users.get(row.userId);
    const totalSpend = offerings.filter((item) => item.userId === row.userId).reduce((sum, item) => sum + item.spend, 0);
    return {
      id: row.id,
      userId: row.userId,
      displayName: user?.displayName ?? '匿名',
      title: row.title,
      body: row.body,
      spend: row.spend,
      likes: likesOf(row.id),
      totalSpend,
      createdAt: row.createdAt,
      boardName: user?.boardName === 'nick' ? 'nick' : 'mask',
    };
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
      otps.set(email, { codeHash, expiresAt });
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
