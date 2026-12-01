import {
  INVITE_DECREMENT_SQL,
  INVITE_INSERT_SQL,
  INVITE_LEDGER_SQL,
  INVITE_REDEEM_SQL,
  OFFERING_DEBIT_SQL,
  OFFERING_INSERT_SQL,
  ORDER_INSERT_SQL,
  ORDER_LEDGER_SQL,
  ORDER_MARK_PAID_SQL,
} from '../src/lib/account-sql.ts';
import type {
  AccountStore,
  CreateOfferingInput,
  GrantInviteInput,
  InviteRow,
  LedgerRow,
  OfferingRow,
  OrderRow,
  SessionRow,
  UserRow,
} from '../src/lib/account-store.ts';

export interface D1Meta { changes?: number }
export interface D1Prepared {
  bind(...values: unknown[]): D1Prepared;
  first<T extends Record<string, unknown>>(): Promise<T | null>;
  all<T extends Record<string, unknown>>(): Promise<{ results?: T[] }>;
  run(): Promise<{ meta?: D1Meta }>;
}
export interface D1Database {
  prepare(query: string): D1Prepared;
  batch(statements: D1Prepared[]): Promise<Array<{ meta?: D1Meta }>>;
}

function changes(result: { meta?: D1Meta } | undefined): number {
  return result?.meta?.changes ?? 0;
}

type UserSql = {
  id: string;
  email: string | null;
  phone: string | null;
  password_hash: string;
  display_name: string;
  created_at: number;
};

function mapUser(row: UserSql): UserRow {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    passwordHash: row.password_hash,
    displayName: row.display_name,
    createdAt: row.created_at,
  };
}

export function createD1Store(db: D1Database): AccountStore {
  return {
    async findUserByEmail(email) {
      const row = await db.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserSql>();
      return row ? mapUser(row) : null;
    },
    async findUserByPhone(phone) {
      const row = await db.prepare('SELECT * FROM users WHERE phone = ?').bind(phone).first<UserSql>();
      return row ? mapUser(row) : null;
    },
    async findUserById(id) {
      const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserSql>();
      return row ? mapUser(row) : null;
    },
    async insertUser(user) {
      try {
        await db.prepare(
          'INSERT INTO users (id, email, phone, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        ).bind(user.id, user.email, user.phone, user.passwordHash, user.displayName, user.createdAt).run();
        return 'ok';
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/unique/i.test(message)) return 'conflict';
        throw error;
      }
    },
    async insertSession(row) {
      await db.prepare(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
      ).bind(row.id, row.userId, row.tokenHash, row.expiresAt).run();
    },
    async findSession(id, now) {
      const row = await db.prepare(
        'SELECT id, user_id, token_hash, expires_at FROM sessions WHERE id = ?',
      ).bind(id).first<{ id: string; user_id: string; token_hash: string; expires_at: number }>();
      if (!row) return null;
      if (row.expires_at <= now) {
        await db.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run();
        return null;
      }
      const session: SessionRow = { id: row.id, userId: row.user_id, tokenHash: row.token_hash, expiresAt: row.expires_at };
      return session;
    },
    async deleteSession(id) {
      await db.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run();
    },
    async balanceOf(userId) {
      const row = await db.prepare(
        'SELECT COALESCE(SUM(delta), 0) AS balance FROM ledger WHERE user_id = ?',
      ).bind(userId).first<{ balance: number }>();
      return row?.balance ?? 0;
    },
    async listLedger(userId, limit) {
      const result = await db.prepare(
        'SELECT id, user_id, delta, reason, ref, created_at FROM ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      ).bind(userId, limit).all<{ id: string; user_id: string; delta: number; reason: LedgerRow['reason']; ref: string | null; created_at: number }>();
      return (result.results ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        delta: row.delta,
        reason: row.reason,
        ref: row.ref,
        createdAt: row.created_at,
      }));
    },
    async insertInvite(row, maxInvites) {
      const result = await db.prepare(INVITE_INSERT_SQL).bind(row.code, row.inviterId, row.usesLeft, row.createdAt, maxInvites).run();
      return changes(result) > 0;
    },
    async findInvite(code) {
      const row = await db.prepare(
        'SELECT code, inviter_id, uses_left, created_at FROM invites WHERE code = ?',
      ).bind(code).first<{ code: string; inviter_id: string; uses_left: number; created_at: number }>();
      if (!row) return null;
      const invite: InviteRow = { code: row.code, inviterId: row.inviter_id, usesLeft: row.uses_left, createdAt: row.created_at };
      return invite;
    },
    async listInvites(inviterId) {
      const result = await db.prepare(
        'SELECT code, inviter_id, uses_left, created_at FROM invites WHERE inviter_id = ? ORDER BY created_at DESC',
      ).bind(inviterId).all<{ code: string; inviter_id: string; uses_left: number; created_at: number }>();
      return (result.results ?? []).map((row) => ({
        code: row.code,
        inviterId: row.inviter_id,
        usesLeft: row.uses_left,
        createdAt: row.created_at,
      }));
    },
    async grantInvite(input: GrantInviteInput) {
      const invite = await this.findInvite(input.code);
      if (!invite || invite.inviterId === input.userId) return 'rejected';
      const [redeemed, decremented, invitee, inviter] = await db.batch([
        db.prepare(INVITE_REDEEM_SQL).bind(input.code, input.userId, input.now),
        db.prepare(INVITE_DECREMENT_SQL).bind(input.code, input.userId, input.now),
        db.prepare(INVITE_LEDGER_SQL).bind(input.inviteeLedgerId, input.userId, input.inviteeDelta, 'invite_in', input.code, input.now, input.userId),
        db.prepare(INVITE_LEDGER_SQL).bind(input.inviterLedgerId, invite.inviterId, input.inviterDelta, 'invite_out', input.code, input.now, input.userId),
      ]);
      if (changes(redeemed) < 1 || changes(decremented) < 1 || changes(invitee) < 1 || changes(inviter) < 1) return 'rejected';
      return 'ok';
    },
    async createOffering(input: CreateOfferingInput) {
      const [debit, inserted] = await db.batch([
        db.prepare(OFFERING_DEBIT_SQL).bind(input.ledgerId, input.userId, -input.spend, input.offeringId, input.now, input.spend),
        db.prepare(OFFERING_INSERT_SQL).bind(input.offeringId, input.userId, input.title, input.body, input.spend, input.now, input.ledgerId),
      ]);
      return changes(debit) > 0 && changes(inserted) > 0;
    },
    async listOfferings(limit) {
      const result = await db.prepare(`
        SELECT o.id, o.user_id, u.display_name, o.title, o.body, o.spend, o.created_at,
          (SELECT COUNT(*) FROM offering_likes l WHERE l.offering_id = o.id) AS likes,
          (SELECT COALESCE(SUM(s.spend), 0) FROM offerings s WHERE s.user_id = o.user_id) AS total_spend
        FROM offerings o
        JOIN users u ON u.id = o.user_id
        ORDER BY o.spend DESC, likes DESC, o.created_at ASC
        LIMIT ?
      `).bind(limit).all<{
        id: string; user_id: string; display_name: string; title: string; body: string;
        spend: number; created_at: number; likes: number; total_spend: number;
      }>();
      return (result.results ?? []).map((row): OfferingRow => ({
        id: row.id,
        userId: row.user_id,
        displayName: row.display_name,
        title: row.title,
        body: row.body,
        spend: row.spend,
        likes: row.likes,
        totalSpend: row.total_spend,
        createdAt: row.created_at,
      }));
    },
    async totalOfferingSpend(userId) {
      const row = await db.prepare(
        'SELECT COALESCE(SUM(spend), 0) AS spend FROM offerings WHERE user_id = ?',
      ).bind(userId).first<{ spend: number }>();
      return row?.spend ?? 0;
    },
    async toggleLike(offeringId, userId) {
      const found = await db.prepare('SELECT id FROM offerings WHERE id = ?').bind(offeringId).first<{ id: string }>();
      if (!found) return null;
      const removed = await db.prepare(
        'DELETE FROM offering_likes WHERE offering_id = ? AND user_id = ?',
      ).bind(offeringId, userId).run();
      const liked = changes(removed) < 1;
      if (liked) {
        await db.prepare(
          'INSERT INTO offering_likes (offering_id, user_id) VALUES (?, ?)',
        ).bind(offeringId, userId).run();
      }
      const row = await db.prepare(
        'SELECT COUNT(*) AS likes FROM offering_likes WHERE offering_id = ?',
      ).bind(offeringId).first<{ likes: number }>();
      return { likes: row?.likes ?? 0, liked };
    },
    async insertOrder(row) {
      await db.prepare(ORDER_INSERT_SQL).bind(row.id, row.userId, row.sku, row.amountCents, row.points, row.createdAt).run();
    },
    async listOrders(userId) {
      const result = await db.prepare(
        'SELECT id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      ).bind(userId).all<{
        id: string; user_id: string; sku: string; amount_cents: number; points: number;
        status: OrderRow['status']; provider: string | null; provider_ref: string | null; created_at: number;
      }>();
      return (result.results ?? []).map((row) => ({
        id: row.id,
        userId: row.user_id,
        sku: row.sku,
        amountCents: row.amount_cents,
        points: row.points,
        status: row.status,
        provider: row.provider,
        providerRef: row.provider_ref,
        createdAt: row.created_at,
      }));
    },
    async findOrder(id) {
      const row = await db.prepare(
        'SELECT id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at FROM orders WHERE id = ?',
      ).bind(id).first<{
        id: string; user_id: string; sku: string; amount_cents: number; points: number;
        status: OrderRow['status']; provider: string | null; provider_ref: string | null; created_at: number;
      }>();
      if (!row) return null;
      return {
        id: row.id,
        userId: row.user_id,
        sku: row.sku,
        amountCents: row.amount_cents,
        points: row.points,
        status: row.status,
        provider: row.provider,
        providerRef: row.provider_ref,
        createdAt: row.created_at,
      };
    },
    async settleOrder(input) {
      const existing = await this.findOrder(input.orderId);
      if (!existing) return 'missing';
      const [updated, credited] = await db.batch([
        db.prepare(ORDER_MARK_PAID_SQL).bind(input.providerRef, input.orderId),
        db.prepare(ORDER_LEDGER_SQL).bind(input.ledgerId, input.now, input.orderId, input.providerRef),
      ]);
      if (changes(updated) < 1 && changes(credited) < 1) return 'not_pending';
      return changes(credited) > 0 ? 'settled' : 'not_pending';
    },
    async rateLimit(key, limit, windowMs, now) {
      // 同一地址的计数允许有很小的并发误差，只用于挡脚本，不是权限边界。
      const row = await db.prepare(
        'SELECT count, window_start FROM rate_limits WHERE key = ?',
      ).bind(key).first<{ count: number; window_start: number }>();
      if (!row || now - row.window_start >= windowMs) {
        await db.prepare(`
          INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start
        `).bind(key, now).run();
        return true;
      }
      if (row.count >= limit) return false;
      await db.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
      return true;
    },
  };
}
