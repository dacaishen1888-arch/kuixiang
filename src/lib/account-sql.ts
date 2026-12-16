/**
 * D1 落账语句。
 * 余额永远是流水合计，不设可写余额列。
 * 扣款、入账都带 WHERE，避免重复请求把象筹加上两次。
 */

export const OFFERING_DEBIT_SQL = `
INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
SELECT ?1, ?2, ?3, 'offering', ?4, ?5
WHERE (
  SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE user_id = ?2
) >= ?6
AND NOT EXISTS (SELECT 1 FROM ledger WHERE id = ?1)
`;

export const OFFERING_INSERT_SQL = `
INSERT INTO offerings (id, user_id, title, body, spend, likes, created_at)
SELECT ?1, ?2, ?3, ?4, ?5, 0, ?6
WHERE EXISTS (SELECT 1 FROM ledger WHERE id = ?7 AND reason = 'offering')
AND NOT EXISTS (SELECT 1 FROM offerings WHERE id = ?1)
`;

export const INVITE_INSERT_SQL = `
INSERT INTO invites (code, inviter_id, uses_left, created_at)
SELECT ?1, ?2, ?3, ?4
WHERE (SELECT COUNT(*) FROM invites WHERE inviter_id = ?2) < ?5
`;

export const INVITE_REDEEM_SQL = `
INSERT INTO invite_redemptions (code, user_id, created_at)
SELECT i.code, ?2, ?3
FROM invites i
WHERE i.code = ?1
  AND i.uses_left > 0
  AND i.inviter_id <> ?2
  AND NOT EXISTS (SELECT 1 FROM invite_redemptions r WHERE r.user_id = ?2)
`;

export const INVITE_DECREMENT_SQL = `
UPDATE invites
SET uses_left = uses_left - 1
WHERE code = ?1
  AND uses_left > 0
  AND EXISTS (
    SELECT 1 FROM invite_redemptions r
    WHERE r.code = ?1 AND r.user_id = ?2 AND r.created_at = ?3
  )
`;

export const INVITE_LEDGER_SQL = `
INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6
WHERE EXISTS (
  SELECT 1 FROM invite_redemptions r
  WHERE r.code = ?5 AND r.user_id = ?7 AND r.created_at = ?6
)
AND NOT EXISTS (SELECT 1 FROM ledger WHERE id = ?1)
`;

export const ORDER_INSERT_SQL = `
INSERT INTO orders (
  id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
  product_id, cash_cents, credit_used, coupon_off, meta, expires_at
)
VALUES (?1, ?2, ?3, ?4, 0, 'pending', NULL, NULL, ?5, ?3, ?6, ?7, ?8, ?9, ?10)
`;

export const ORDER_MARK_PAID_SQL = `
UPDATE orders
SET status = 'paid', provider = 'webhook', provider_ref = ?1
WHERE id = ?2 AND status = 'pending'
`;

/** 绑号带占用检查一条语句完成；users.phone 唯一索引再兜住并发竞态。 */
export const BIND_PHONE_SQL = `
UPDATE users
SET phone = ?1
WHERE id = ?2
  AND NOT EXISTS (SELECT 1 FROM users WHERE phone = ?1 AND id <> ?2)
`;

export const ORDER_LEDGER_SQL = `
INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
SELECT ?1, o.user_id, o.points, 'recharge', o.id, ?2
FROM orders o
WHERE o.id = ?3
  AND o.status = 'paid'
  AND o.provider_ref = ?4
  AND NOT EXISTS (
    SELECT 1 FROM ledger l WHERE l.reason = 'recharge' AND l.ref = o.id
  )
`;

/**
 * 后台/admin（migration 0006）。
 * 活跃口径：窗口内有 ledger 流水或 checkins 签到的去重用户；
 * sessions 只有 expires_at、没有创建时间，推不出登录时刻，不算活跃。
 * 收入口径：status = 'paid' 订单实付现金分 COALESCE(cash_cents, amount_cents)，
 * 按订单 created_at 归日（orders 没有 paid_at 列）。
 */

export const ADMIN_ORDERS_SELECT_SQL = `
SELECT o.id, o.user_id,
  COALESCE(NULLIF(u.username, ''), u.email, u.phone, u.display_name, o.user_id) AS user_label,
  COALESCE(o.cash_cents, o.amount_cents) AS amount_cents,
  o.status, o.created_at,
  COALESCE(NULLIF(o.meta, ''), o.product_id, o.sku) AS note
FROM orders o
LEFT JOIN users u ON u.id = o.user_id
`;

export const ADMIN_STATS_TOTALS_SQL = `
SELECT
  (SELECT COUNT(*) FROM users) AS total_users,
  (SELECT COUNT(*) FROM users WHERE created_at >= ?1) AS new_today,
  (SELECT COUNT(*) FROM users WHERE created_at >= ?2) AS new_d7,
  (SELECT COUNT(*) FROM users WHERE created_at >= ?3) AS new_d30,
  (SELECT COALESCE(SUM(COALESCE(cash_cents, amount_cents)), 0) FROM orders
    WHERE status = 'paid' AND created_at >= ?1) AS revenue_today,
  (SELECT COALESCE(SUM(COALESCE(cash_cents, amount_cents)), 0) FROM orders
    WHERE status = 'paid' AND created_at >= ?2) AS revenue_d7,
  (SELECT COALESCE(SUM(COALESCE(cash_cents, amount_cents)), 0) FROM orders
    WHERE status = 'paid' AND created_at >= ?3) AS revenue_d30
`;

export const ADMIN_ACTIVE_SQL = `
SELECT COUNT(*) AS n FROM (
  SELECT user_id FROM ledger WHERE created_at >= ?1
  UNION
  SELECT user_id FROM checkins WHERE day >= ?2
)
`;

export const ADMIN_TREND_DAY_SQL = `
SELECT
  (SELECT COUNT(*) FROM users WHERE created_at >= ?1 AND created_at < ?2) AS new_users,
  (SELECT COALESCE(SUM(COALESCE(cash_cents, amount_cents)), 0) FROM orders
    WHERE status = 'paid' AND created_at >= ?1 AND created_at < ?2) AS revenue_cents
`;

export const CONTENT_OVERRIDE_UPSERT_SQL = `
INSERT INTO content_overrides (key, value, updated_by, updated_at)
VALUES (?1, ?2, ?3, ?4)
ON CONFLICT(key) DO UPDATE SET
  value = excluded.value,
  updated_by = excluded.updated_by,
  updated_at = excluded.updated_at
`;

export const AUDIT_INSERT_SQL = `
INSERT INTO admin_audit_log (id, actor_id, action, target, detail, created_at)
VALUES (?1, ?2, ?3, ?4, ?5, ?6)
`;
