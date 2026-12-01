export type UserRow = {
  id: string;
  email: string | null;
  phone: string | null;
  passwordHash: string;
  displayName: string;
  createdAt: number;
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

export type LedgerReason = 'invite_in' | 'invite_out' | 'offering' | 'recharge';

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
};

export type OrderStatus = 'pending' | 'paid' | 'cancelled';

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
  totalOfferingSpend(userId: string): Promise<number>;
  toggleLike(offeringId: string, userId: string): Promise<{ likes: number; liked: boolean } | null>;
  insertOrder(row: OrderRow): Promise<void>;
  listOrders(userId: string): Promise<OrderRow[]>;
  findOrder(id: string): Promise<OrderRow | null>;
  settleOrder(input: { orderId: string; providerRef: string; ledgerId: string; now: number }): Promise<'settled' | 'missing' | 'not_pending'>;
  rateLimit(key: string, limit: number, windowMs: number, now: number): Promise<boolean>;
}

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
        if ((user.email && existing.email === user.email) || (user.phone && existing.phone === user.phone)) return 'conflict';
      }
      users.set(user.id, user);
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
      order.status = 'paid';
      order.provider = 'webhook';
      order.providerRef = input.providerRef;
      if (!ledger.some((row) => row.reason === 'recharge' && row.ref === order.id)) {
        ledger.push({
          id: input.ledgerId,
          userId: order.userId,
          delta: order.points,
          reason: 'recharge',
          ref: order.id,
          createdAt: input.now,
        });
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
  };
}
