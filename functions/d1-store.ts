import { isLampProduct, maskName, productById, spendShareCredits } from '../src/lib/account-model.ts';
import {
  ADMIN_ACTIVE_SQL,
  ADMIN_CREDITS_SPENT_SQL,
  ADMIN_ORDERS_SELECT_SQL,
  ADMIN_STATS_TOTALS_SQL,
  ADMIN_TREND_DAY_SQL,
  CREDITS_BY_SOURCE_SQL,
  AUDIT_INSERT_SQL,
  BIND_PHONE_SQL,
  BIND_PHONE_SQL_LEGACY,
  CLEAR_UNVERIFIED_PHONE_SQL,
  CONTENT_OVERRIDE_UPSERT_SQL,
  INVITE_DECREMENT_SQL,
  INVITE_INSERT_SQL,
  INVITE_LEDGER_SQL,
  INVITE_REDEEM_SQL,
  LAMP_CREDIT_DEBIT_SQL,
  LAMP_CREDIT_ENTITLEMENT_SQL,
  LAMP_CREDIT_OFFERING_SQL,
  LAMP_CREDIT_ORDER_SQL,
  LAMP_OFFERING_SYNC_SQL,
  LAMP_PENDING_DEBIT_SQL,
  LAMP_PENDING_MARK_PAID_SQL,
  OFFERING_DEBIT_SQL,
  OFFERING_INSERT_SQL,
  ORDER_INSERT_SQL,
  ORDER_MARK_PAID_SQL,
} from '../src/lib/account-sql.ts';
import type {
  AccountStore,
  AdminOrderRow,
  AuditRow,
  ContentOverrideRow,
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
  invited_by?: string | null;
  board_name?: string | null;
  username?: string | null;
  role?: string | null;
  disabled?: number | null;
  phone_verified?: number | null;
};

type OrderSql = {
  id: string; user_id: string; sku: string; amount_cents: number; points: number;
  status: OrderRow['status']; provider: string | null; provider_ref: string | null; created_at: number;
  product_id: string | null; cash_cents: number | null; credit_used: number | null;
  coupon_off: number | null; meta: string | null; expires_at: number | null;
};

function mapOrder(row: OrderSql): OrderRow {
  return {
    id: row.id,
    userId: row.user_id,
    sku: row.sku,
    productId: row.product_id || row.sku,
    amountCents: row.amount_cents,
    points: row.points,
    cashCents: row.cash_cents ?? row.amount_cents,
    creditUsed: row.credit_used ?? 0,
    couponOffCents: row.coupon_off ?? 0,
    meta: row.meta ?? '',
    expiresAt: row.expires_at ?? 0,
    status: row.status,
    provider: row.provider,
    providerRef: row.provider_ref,
    createdAt: row.created_at,
  };
}

function mapUser(row: UserSql): UserRow {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    passwordHash: row.password_hash,
    displayName: row.display_name,
    createdAt: row.created_at,
    invitedBy: row.invited_by ?? null,
    boardName: row.board_name === 'nick' ? 'nick' : 'mask',
    username: row.username ?? null,
    role: row.role === 'admin' ? 'admin' : 'user',
    disabled: row.disabled === 1,
    phoneVerified: row.phone_verified == null
      ? Boolean(row.phone && !row.password_hash)
      : row.phone_verified === 1,
  };
}

function missingColumn(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /no such column/i.test(message);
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
          'INSERT INTO users (id, email, phone, username, password_hash, display_name, created_at, role, disabled, phone_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(user.id, user.email, user.phone, user.username ?? null, user.passwordHash, user.displayName, user.createdAt, user.role === 'admin' ? 'admin' : 'user', user.disabled ? 1 : 0, user.phoneVerified ? 1 : 0).run();
        return 'ok';
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/unique/i.test(message)) return 'conflict';
        if (!missingColumn(error)) throw error;
        try {
          await db.prepare(
            'INSERT INTO users (id, email, phone, username, password_hash, display_name, created_at, role, disabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ).bind(user.id, user.email, user.phone, user.username ?? null, user.passwordHash, user.displayName, user.createdAt, user.role === 'admin' ? 'admin' : 'user', user.disabled ? 1 : 0).run();
          return 'ok';
        } catch (legacyError) {
          const legacyMessage = legacyError instanceof Error ? legacyError.message : '';
          if (/unique/i.test(legacyMessage)) return 'conflict';
          throw legacyError;
        }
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
    async creditsBySource(userId) {
      const row = await db.prepare(CREDITS_BY_SOURCE_SQL).bind(userId ?? '')
        .first<{ recharge: number; adjust: number; grant_credits: number; spent: number }>();
      return { recharge: row?.recharge ?? 0, adjust: row?.adjust ?? 0, grant: row?.grant_credits ?? 0, spent: row?.spent ?? 0 };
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
      await db.prepare(`UPDATE users SET invited_by = ? WHERE id = ? AND invited_by IS NULL`).bind(invite.inviterId, input.userId).run();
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
        SELECT o.id, o.user_id, CASE WHEN o.body LIKE '匿名%' THEN '匿名' ELSE u.display_name END AS display_name, CASE WHEN o.body LIKE '匿名%' THEN 'mask' ELSE u.board_name END AS board_name, o.title, o.body, o.spend, o.created_at,
          (SELECT COUNT(*) FROM offering_likes l WHERE l.offering_id = o.id) AS likes,
          (SELECT COALESCE(SUM(s.spend), 0) FROM offerings s WHERE s.user_id = o.user_id) AS total_spend
        FROM offerings o
        JOIN users u ON u.id = o.user_id
        ORDER BY o.spend DESC, likes DESC, o.created_at ASC
        LIMIT ?
      `).bind(limit).all<{
        id: string; user_id: string; display_name: string; board_name?: string | null; title: string; body: string;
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
        boardName: row.board_name === 'nick' ? 'nick' : 'mask',
      }));
    },
    async listPublicHonors(limit) {
      const result = await db.prepare(`
        SELECT o.id, u.display_name, u.board_name, o.cash_cents, o.amount_cents
        FROM orders o
        JOIN users u ON u.id = o.user_id
        WHERE o.status = 'paid' AND o.product_id = 'honor-plaque'
        ORDER BY o.created_at ASC
        LIMIT ?
      `).bind(limit).all<{ id: string; display_name: string; board_name?: string | null; cash_cents: number | null; amount_cents: number }>();
      return (result.results ?? []).map((row) => ({
        id: row.id,
        name: row.board_name === 'nick' ? row.display_name : maskName(row.display_name),
        amountCents: row.cash_cents ?? row.amount_cents,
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
      await db.prepare(ORDER_INSERT_SQL).bind(
        row.id, row.userId, row.productId || row.sku, row.amountCents, row.createdAt,
        row.cashCents, row.creditUsed, row.couponOffCents, row.meta, row.expiresAt,
      ).run();
    },
    async listOrders(userId) {
      const result = await db.prepare(
        `SELECT id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
          product_id, cash_cents, credit_used, coupon_off, meta, expires_at
         FROM orders WHERE user_id = ? ORDER BY created_at DESC`,
      ).bind(userId).all<OrderSql>();
      return (result.results ?? []).map(mapOrder);
    },
    async findOrder(id) {
      const row = await db.prepare(
        `SELECT id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
          product_id, cash_cents, credit_used, coupon_off, meta, expires_at
         FROM orders WHERE id = ?`,
      ).bind(id).first<OrderSql>();
      return row ? mapOrder(row) : null;
    },
    async settleOrder(input) {
      const existing = await this.findOrder(input.orderId);
      if (!existing) return 'missing';
      if (existing.status !== 'pending') return 'not_pending';
      if (existing.expiresAt && existing.expiresAt <= input.now) return 'not_pending';
      const updated = await db.prepare(ORDER_MARK_PAID_SQL).bind(input.providerRef, input.orderId).run();
      if (changes(updated) < 1) return 'not_pending';
      const product = productById(existing.productId || existing.sku);
      if (product?.grant) {
        await db.prepare(`
          INSERT INTO entitlements (user_id, kind, balance) VALUES (?, ?, 1)
          ON CONFLICT(user_id, kind) DO UPDATE SET balance = balance + 1
        `).bind(existing.userId, product.grant).run();
      }
      if (product && product.credits > 0) {
        await db.prepare(`
          INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
          SELECT ?, ?, ?, 'topup', ?, ?
          WHERE NOT EXISTS (SELECT 1 FROM ledger WHERE reason = 'topup' AND ref = ?)
        `).bind(`topup:${existing.id}`, existing.userId, product.credits, existing.id, input.now, existing.id).run();
      }
      const buyer = await this.findUserById(existing.userId);
      const share = spendShareCredits(existing.cashCents);
      if (buyer?.invitedBy && share > 0) {
        await db.prepare(
          `INSERT INTO ledger (id, user_id, delta, reason, ref, created_at) VALUES (?, ?, ?, 'invite_spend', ?, ?)`,
        ).bind(input.ledgerId, buyer.invitedBy, share, existing.id, input.now).run();
      }
      await db.prepare(`UPDATE coupons SET status = 'used' WHERE order_id = ? AND status = 'held'`).bind(existing.id).run();
      return 'settled';
    },
    async createCreditPaidLampOrder(input) {
      const order = input.order;
      const title = productById(order.productId || order.sku)?.name ?? '祈福灯';
      const [debit, inserted] = await db.batch([
        db.prepare(LAMP_CREDIT_DEBIT_SQL).bind(input.ledgerId, order.userId, -input.spend, order.id, input.now, input.spend),
        db.prepare(LAMP_CREDIT_ORDER_SQL).bind(
          order.id, order.userId, order.productId || order.sku, order.amountCents, order.createdAt,
          input.spend, order.meta, order.expiresAt, input.ledgerId,
        ),
        db.prepare(LAMP_CREDIT_OFFERING_SQL).bind(order.id, order.userId, title, order.meta || '祈福', input.spend, order.createdAt, input.ledgerId),
        db.prepare(LAMP_CREDIT_ENTITLEMENT_SQL).bind(order.userId, input.ledgerId),
      ]);
      return changes(debit) > 0 && changes(inserted) > 0 ? 'paid' : 'insufficient';
    },
    async payPendingLampOrderWithCredits(input) {
      const order = await this.findOrder(input.orderId);
      if (!order || order.userId !== input.userId || !isLampProduct(order.productId || order.sku)) return 'not_found';
      if (order.status !== 'pending') return 'not_pending';
      if (order.expiresAt && order.expiresAt <= input.now) return 'not_pending';
      const remaining = order.cashCents;
      if (remaining <= 0) {
        const updated = await db.prepare(
          `UPDATE orders SET status = 'paid', provider = 'credits', provider_ref = id, cash_cents = 0
           WHERE id = ? AND user_id = ? AND status = 'pending'`,
        ).bind(order.id, input.userId).run();
        if (changes(updated) < 1) return 'not_pending';
        await db.prepare(LAMP_OFFERING_SYNC_SQL).run();
        await db.prepare(`
          INSERT INTO entitlements (user_id, kind, balance) VALUES (?, 'lamp', 1)
          ON CONFLICT(user_id, kind) DO UPDATE SET balance = balance + 1
        `).bind(order.userId).run();
        await db.prepare(`UPDATE coupons SET status = 'used' WHERE order_id = ? AND status = 'held'`).bind(order.id).run();
        return 'paid';
      }
      const [debit, updated] = await db.batch([
        db.prepare(LAMP_PENDING_DEBIT_SQL).bind(input.ledgerId, input.userId, -remaining, order.id, input.now, remaining),
        db.prepare(LAMP_PENDING_MARK_PAID_SQL).bind(order.id, input.userId, input.ledgerId),
        db.prepare(LAMP_OFFERING_SYNC_SQL),
        db.prepare(LAMP_CREDIT_ENTITLEMENT_SQL).bind(order.userId, input.ledgerId),
        db.prepare(`UPDATE coupons SET status = 'used' WHERE order_id = ? AND status = 'held'
                    AND EXISTS (SELECT 1 FROM ledger WHERE id = ? AND reason = 'offering')`).bind(order.id, input.ledgerId),
      ]);
      return changes(debit) > 0 && changes(updated) > 0 ? 'paid' : 'insufficient';
    },
    async syncPaidLampOfferings() {
      await db.prepare(LAMP_OFFERING_SYNC_SQL).run();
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
    async postLedger(entry, minBalance) {
      const sql = minBalance == null
        ? `INSERT INTO ledger (id, user_id, delta, reason, ref, created_at) VALUES (?, ?, ?, ?, ?, ?)`
        : `INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
           SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE user_id = ?) >= ?`;
      const result = minBalance == null
        ? await db.prepare(sql).bind(entry.id, entry.userId, entry.delta, entry.reason, entry.ref, entry.createdAt).run()
        : await db.prepare(sql).bind(entry.id, entry.userId, entry.delta, entry.reason, entry.ref, entry.createdAt, entry.userId, minBalance).run();
      return changes(result) > 0;
    },
    async ensureCoupon(userId, name, offCents) {
      await db.prepare(
        `INSERT INTO coupons (id, user_id, name, off_cents, status, order_id)
         SELECT ?, ?, ?, ?, 'open', NULL
         WHERE NOT EXISTS (SELECT 1 FROM coupons WHERE user_id = ? AND name = ?)`,
      ).bind(crypto.randomUUID(), userId, name, offCents, userId, name).run();
    },
    async listCoupons(userId) {
      const result = await db.prepare(
        `SELECT id, user_id, name, off_cents, status, order_id FROM coupons WHERE user_id = ?`,
      ).bind(userId).all<{ id: string; user_id: string; name: string; off_cents: number; status: 'open' | 'held' | 'used'; order_id: string | null }>();
      return (result.results ?? []).map((row) => ({
        id: row.id, userId: row.user_id, name: row.name, offCents: row.off_cents, status: row.status, orderId: row.order_id,
      }));
    },
    async holdCoupon(userId, couponId, orderId) {
      const result = await db.prepare(
        `UPDATE coupons SET status = 'held', order_id = ? WHERE id = ? AND user_id = ? AND status = 'open'`,
      ).bind(orderId, couponId, userId).run();
      return changes(result) > 0;
    },
    async releaseOrderCoupon(orderId) {
      await db.prepare(`UPDATE coupons SET status = 'open', order_id = NULL WHERE order_id = ? AND status = 'held'`).bind(orderId).run();
    },
    async consumeOrderCoupon(orderId) {
      await db.prepare(`UPDATE coupons SET status = 'used' WHERE order_id = ? AND status = 'held'`).bind(orderId).run();
    },
    async checkin(userId, day) {
      const result = await db.prepare(
        `INSERT INTO checkins (user_id, day) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM checkins WHERE user_id = ? AND day = ?)`,
      ).bind(userId, day, userId, day).run();
      return changes(result) > 0 ? 'ok' : 'already';
    },
    async addEntitlement(userId, kind, delta) {
      await db.prepare(`
        INSERT INTO entitlements (user_id, kind, balance) VALUES (?, ?, ?)
        ON CONFLICT(user_id, kind) DO UPDATE SET balance = balance + ?
      `).bind(userId, kind, delta, delta).run();
      return this.entitlement(userId, kind);
    },
    async entitlement(userId, kind) {
      const row = await db.prepare(`SELECT balance FROM entitlements WHERE user_id = ? AND kind = ?`).bind(userId, kind).first<{ balance: number }>();
      return row?.balance ?? 0;
    },
    async useEntitlement(userId, kind) {
      const result = await db.prepare(
        `UPDATE entitlements SET balance = balance - 1 WHERE user_id = ? AND kind = ? AND balance >= 1`,
      ).bind(userId, kind).run();
      return changes(result) > 0;
    },
    async saveOtp(email, codeHash, expiresAt) {
      await db.prepare(`
        INSERT INTO otp_codes (email, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0)
        ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
      `).bind(email, codeHash, expiresAt).run();
    },
    async takeOtp(email, now) {
      const row = await db.prepare(`SELECT code_hash, expires_at FROM otp_codes WHERE email = ?`).bind(email).first<{ code_hash: string; expires_at: number }>();
      await db.prepare(`DELETE FROM otp_codes WHERE email = ?`).bind(email).run();
      if (!row || row.expires_at <= now) return null;
      return { codeHash: row.code_hash };
    },
    async peekOtp(email, now) {
      const row = await db.prepare(`SELECT code_hash, expires_at, attempts FROM otp_codes WHERE email = ?`).bind(email).first<{ code_hash: string; expires_at: number; attempts: number }>();
      if (!row || row.expires_at <= now) {
        if (row) await db.prepare(`DELETE FROM otp_codes WHERE email = ?`).bind(email).run();
        return null;
      }
      return { codeHash: row.code_hash, attempts: row.attempts ?? 0 };
    },
    async failOtp(email, maxAttempts) {
      await db.prepare(`UPDATE otp_codes SET attempts = attempts + 1 WHERE email = ?`).bind(email).run();
      const row = await db.prepare(`SELECT attempts FROM otp_codes WHERE email = ?`).bind(email).first<{ attempts: number }>();
      if (row && row.attempts >= maxAttempts) await db.prepare(`DELETE FROM otp_codes WHERE email = ?`).bind(email).run();
    },
    async deleteOtp(email) {
      await db.prepare(`DELETE FROM otp_codes WHERE email = ?`).bind(email).run();
    },
    async bindPhone(userId, phone) {
      try {
        await db.prepare(CLEAR_UNVERIFIED_PHONE_SQL).bind(phone, userId).run();
        const result = await db.prepare(BIND_PHONE_SQL).bind(phone, userId).run();
        return changes(result) > 0 ? 'ok' : 'conflict';
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/unique/i.test(message)) return 'conflict';
        if (!missingColumn(error)) throw error;
        try {
          const result = await db.prepare(BIND_PHONE_SQL_LEGACY).bind(phone, userId).run();
          return changes(result) > 0 ? 'ok' : 'conflict';
        } catch (legacyError) {
          const legacyMessage = legacyError instanceof Error ? legacyError.message : '';
          if (/unique/i.test(legacyMessage)) return 'conflict';
          throw legacyError;
        }
      }
    },
    async clearUnverifiedPhone(userId) {
      try {
        await db.prepare(`UPDATE users SET phone = NULL, phone_verified = 0 WHERE id = ? AND COALESCE(phone_verified, 0) = 0`).bind(userId).run();
      } catch (error) {
        if (!missingColumn(error)) throw error;
        await db.prepare(`UPDATE users SET phone = NULL WHERE id = ? AND (password_hash <> '' AND password_hash IS NOT NULL)`).bind(userId).run();
      }
    },
    async updateUser(id, patch) {
      if (patch.displayName != null) await db.prepare(`UPDATE users SET display_name = ? WHERE id = ?`).bind(patch.displayName, id).run();
      if (patch.email != null) await db.prepare(`UPDATE users SET email = ? WHERE id = ?`).bind(patch.email, id).run();
      if (patch.passwordHash != null) await db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).bind(patch.passwordHash, id).run();
      if (patch.invitedBy != null) await db.prepare(`UPDATE users SET invited_by = ? WHERE id = ?`).bind(patch.invitedBy, id).run();
      if (patch.boardName != null) await db.prepare(`UPDATE users SET board_name = ? WHERE id = ?`).bind(patch.boardName, id).run();
      if (patch.phone != null) await db.prepare(`UPDATE users SET phone = ? WHERE id = ?`).bind(patch.phone, id).run();
      if (patch.username != null) await db.prepare(`UPDATE users SET username = ? WHERE id = ?`).bind(patch.username, id).run();
      if (patch.role != null) await db.prepare(`UPDATE users SET role = ? WHERE id = ?`).bind(patch.role, id).run();
      if (patch.disabled != null) await db.prepare(`UPDATE users SET disabled = ? WHERE id = ?`).bind(patch.disabled ? 1 : 0, id).run();
      if (patch.phoneVerified != null) {
        try {
          await db.prepare(`UPDATE users SET phone_verified = ? WHERE id = ?`).bind(patch.phoneVerified ? 1 : 0, id).run();
        } catch (error) {
          if (!missingColumn(error)) throw error;
        }
      }
    },
    async findUserByUsername(username) {
      const row = await db.prepare('SELECT * FROM users WHERE username = ?').bind(username).first<UserSql>();
      return row ? mapUser(row) : null;
    },
    async searchUsers(query) {
      const q = query.trim();
      const like = `%${q.replace(/[%_]/g, '')}%`;
      const result = await db.prepare(
        `SELECT * FROM users
         WHERE ? = '' OR id = ? OR email LIKE ? OR phone LIKE ? OR username LIKE ?
         ORDER BY created_at DESC LIMIT 50`,
      ).bind(q, q, like, like, like).all<UserSql>();
      return (result.results ?? []).map(mapUser);
    },
    async countAdmins() {
      const row = await db.prepare(`SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND disabled = 0`).first<{ n: number }>();
      return row?.n ?? 0;
    },
    async deleteUserSessions(userId) {
      await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
    },
    async loadCharts(userId) {
      const row = await db.prepare('SELECT payload FROM saved_charts WHERE user_id = ?').bind(userId).first<{ payload: string }>();
      return row?.payload ?? null;
    },
    async saveCharts(userId, payload, now) {
      await db.prepare(
        `INSERT INTO saved_charts (user_id, payload, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
      ).bind(userId, payload, now).run();
    },
    async recordAdjustment(input) {
      const ledgerResult = await db.prepare(
        `INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
         SELECT ?, ?, ?, 'adjust', ?, ?
         WHERE NOT EXISTS (SELECT 1 FROM ledger WHERE id = ?)`,
      ).bind(input.ledgerId, input.userId, input.delta, input.id, input.now, input.ledgerId).run();
      if (changes(ledgerResult) < 1) return false;
      await db.prepare(
        'INSERT INTO adjustments (id, user_id, actor_id, delta, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).bind(input.id, input.userId, input.actorId, input.delta, input.note, input.now).run();
      return true;
    },
    async listActivity(limit) {
      const result = await db.prepare(
        `SELECT id, kind, user_id, actor_id, amount, note, created_at FROM (
           SELECT id, 'adjust' AS kind, user_id, actor_id, delta AS amount, note, created_at FROM adjustments
           UNION ALL
           SELECT id, 'recharge' AS kind, user_id, user_id AS actor_id, COALESCE(cash_cents, amount_cents) AS amount,
                  COALESCE(NULLIF(meta, ''), sku) AS note, created_at
           FROM orders WHERE status = 'paid'
         ) ORDER BY created_at DESC LIMIT ?`,
      ).bind(limit).all<{ id: string; kind: 'recharge' | 'adjust'; user_id: string; actor_id: string; amount: number; note: string; created_at: number }>();
      return (result.results ?? []).map((row) => ({
        id: row.id,
        kind: row.kind,
        userId: row.user_id,
        actorId: row.actor_id,
        amount: row.amount,
        note: row.note,
        createdAt: row.created_at,
      }));
    },
    async listAdminOrders(filter) {
      const where: string[] = [];
      const binds: unknown[] = [];
      if (filter.status) { where.push('o.status = ?'); binds.push(filter.status); }
      if (filter.from != null) { where.push('o.created_at >= ?'); binds.push(filter.from); }
      if (filter.toExclusive != null) { where.push('o.created_at < ?'); binds.push(filter.toExclusive); }
      const q = (filter.user ?? '').trim();
      if (q) {
        const like = `%${q.replace(/[%_]/g, '')}%`;
        where.push('(o.user_id = ? OR u.username LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.display_name LIKE ?)');
        binds.push(q, like, like, like, like);
      }
      const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
      const countRow = await db.prepare(
        `SELECT COUNT(*) AS n FROM orders o LEFT JOIN users u ON u.id = o.user_id${clause}`,
      ).bind(...binds).first<{ n: number }>();
      const result = await db.prepare(
        `${ADMIN_ORDERS_SELECT_SQL}${clause} ORDER BY o.created_at DESC, o.id DESC LIMIT ? OFFSET ?`,
      ).bind(...binds, filter.limit, filter.offset).all<{
        id: string; user_id: string; user_label: string; amount_cents: number;
        total_cents: number; cash_cents: number; credit_used: number; provider: string | null;
        status: string; created_at: number; note: string;
      }>();
      const orders = (result.results ?? []).map((row): AdminOrderRow => ({
        id: row.id,
        userId: row.user_id,
        userLabel: row.user_label,
        amountCents: row.amount_cents,
        totalCents: row.total_cents,
        cashCents: row.cash_cents,
        creditUsed: row.credit_used,
        provider: row.provider ?? null,
        status: row.status,
        createdAt: row.created_at,
        note: row.note ?? '',
      }));
      return { orders, total: countRow?.n ?? 0 };
    },
    async adminStats(input) {
      const totals = await db.prepare(ADMIN_STATS_TOTALS_SQL)
        .bind(input.todayStart, input.d7Start, input.d30Start)
        .first<{
          total_users: number; new_today: number; new_d7: number; new_d30: number;
          revenue_today: number; revenue_d7: number; revenue_d30: number;
        }>();
      const active = async (start: number, day: string) => {
        const row = await db.prepare(ADMIN_ACTIVE_SQL).bind(start, day).first<{ n: number }>();
        return row?.n ?? 0;
      };
      const [activeToday, activeD7, activeD30] = await Promise.all([
        active(input.todayStart, input.todayDay),
        active(input.d7Start, input.d7Day),
        active(input.d30Start, input.d30Day),
      ]);
      const creditsSpentSince = async (start: number) => {
        const row = await db.prepare(ADMIN_CREDITS_SPENT_SQL).bind(start).first<{ credits: number }>();
        return row?.credits ?? 0;
      };
      const [creditsToday, creditsD7, creditsD30] = await Promise.all([
        creditsSpentSince(input.todayStart),
        creditsSpentSince(input.d7Start),
        creditsSpentSince(input.d30Start),
      ]);
      const trend30 = await Promise.all(input.days.map(async ({ day, start, end }) => {
        const row = await db.prepare(ADMIN_TREND_DAY_SQL).bind(start, end)
          .first<{ new_users: number; revenue_cents: number }>();
        return { day, newUsers: row?.new_users ?? 0, revenueCents: row?.revenue_cents ?? 0 };
      }));
      return {
        totalUsers: totals?.total_users ?? 0,
        newUsers: { today: totals?.new_today ?? 0, d7: totals?.new_d7 ?? 0, d30: totals?.new_d30 ?? 0 },
        activeUsers: { today: activeToday, d7: activeD7, d30: activeD30 },
        revenueCents: {
          today: totals?.revenue_today ?? 0,
          d7: totals?.revenue_d7 ?? 0,
          d30: totals?.revenue_d30 ?? 0,
        },
        creditsSpent: { today: creditsToday, d7: creditsD7, d30: creditsD30 },
        creditsBySource: await this.creditsBySource(),
        trend30,
      };
    },
    async listContentOverrides() {
      const result = await db.prepare(
        'SELECT key, value, updated_by, updated_at FROM content_overrides ORDER BY key',
      ).all<{ key: string; value: string; updated_by: string; updated_at: number }>();
      return (result.results ?? []).map((row): ContentOverrideRow => ({
        key: row.key, value: row.value, updatedBy: row.updated_by, updatedAt: row.updated_at,
      }));
    },
    async getContentOverride(key) {
      const row = await db.prepare(
        'SELECT key, value, updated_by, updated_at FROM content_overrides WHERE key = ?',
      ).bind(key).first<{ key: string; value: string; updated_by: string; updated_at: number }>();
      return row ? { key: row.key, value: row.value, updatedBy: row.updated_by, updatedAt: row.updated_at } : null;
    },
    async setContentOverride(row) {
      await db.prepare(CONTENT_OVERRIDE_UPSERT_SQL).bind(row.key, row.value, row.updatedBy, row.updatedAt).run();
    },
    async deleteContentOverride(key) {
      await db.prepare('DELETE FROM content_overrides WHERE key = ?').bind(key).run();
    },
    async recordAudit(row: AuditRow) {
      await db.prepare(AUDIT_INSERT_SQL)
        .bind(row.id, row.actorId, row.action, row.target, row.detail, row.createdAt).run();
    },
    async listAudit(limit, offset) {
      const countRow = await db.prepare('SELECT COUNT(*) AS n FROM admin_audit_log').first<{ n: number }>();
      const result = await db.prepare(
        `SELECT id, actor_id, action, target, detail, created_at FROM admin_audit_log
         ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      ).bind(limit, offset).all<{
        id: string; actor_id: string; action: string; target: string; detail: string; created_at: number;
      }>();
      return {
        entries: (result.results ?? []).map((row): AuditRow => ({
          id: row.id, actorId: row.actor_id, action: row.action,
          target: row.target, detail: row.detail, createdAt: row.created_at,
        })),
        total: countRow?.n ?? 0,
      };
    },
    async expireOrders(now) {
      const due = await db.prepare(
        `SELECT id, user_id, credit_used FROM orders WHERE status = 'pending' AND expires_at > 0 AND expires_at <= ?`,
      ).bind(now).all<{ id: string; user_id: string; credit_used: number }>();
      for (const order of due.results ?? []) {
        await db.prepare(`UPDATE orders SET status = 'expired' WHERE id = ? AND status = 'pending'`).bind(order.id).run();
        if (order.credit_used > 0) {
          await db.prepare(
            `INSERT INTO ledger (id, user_id, delta, reason, ref, created_at) VALUES (?, ?, ?, 'hold_release', ?, ?)`,
          ).bind(crypto.randomUUID(), order.user_id, order.credit_used, order.id, now).run();
        }
        await db.prepare(`UPDATE coupons SET status = 'open', order_id = NULL WHERE order_id = ? AND status = 'held'`).bind(order.id).run();
      }
    },
  };
}
