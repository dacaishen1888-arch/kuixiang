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
SET phone = ?1, phone_verified = 1
WHERE id = ?2
  AND NOT EXISTS (
    SELECT 1 FROM users
    WHERE phone = ?1 AND id <> ?2 AND COALESCE(phone_verified, 0) = 1
  )
`;

export const BIND_PHONE_SQL_LEGACY = `
UPDATE users
SET phone = ?1
WHERE id = ?2
  AND NOT EXISTS (SELECT 1 FROM users WHERE phone = ?1 AND id <> ?2)
`;

export const CLEAR_UNVERIFIED_PHONE_SQL = `
UPDATE users
SET phone = NULL, phone_verified = 0
WHERE phone = ?1
  AND id <> ?2
  AND COALESCE(phone_verified, 0) = 0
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
  o.amount_cents AS total_cents,
  COALESCE(o.cash_cents, o.amount_cents) AS cash_cents,
  COALESCE(o.credit_used, 0) AS credit_used,
  o.provider,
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

/**
 * 祈福灯上神龛：offerings.id 直接用订单 id，一单最多一条案，重复同步不会重复上榜。
 * spend 按实付价值记象筹（100 象筹 = 1 元 = 100 分）：已抵扣象筹 + 实付现金分。
 * 只同步 status='paid' 的灯单，待支付/过期/取消的灯不上榜。
 */
export const LAMP_OFFERING_SYNC_SQL = `
INSERT INTO offerings (id, user_id, title, body, spend, likes, created_at)
SELECT o.id, o.user_id,
  CASE COALESCE(o.product_id, o.sku)
    WHEN 'lamp-month' THEN '祈福灯·一月'
    WHEN 'lamp-hundred' THEN '祈福灯·百日'
    WHEN 'lamp-year' THEN '祈福灯·一年'
    WHEN 'lamp-life' THEN '祈福灯·终身'
    ELSE '祈福灯'
  END,
  COALESCE(NULLIF(o.meta, ''), '祈福'),
  COALESCE(o.credit_used, 0) + COALESCE(o.cash_cents, o.amount_cents),
  0, o.created_at
FROM orders o
WHERE o.status = 'paid'
  AND COALESCE(o.product_id, o.sku) IN ('lamp-month', 'lamp-hundred', 'lamp-year', 'lamp-life')
  AND NOT EXISTS (SELECT 1 FROM offerings f WHERE f.id = o.id)
`;

/** 象筹全额付清新灯单：先扣筹（余额够才落账），后面的订单/案/权益都以这笔流水存在为前提。 */
export const LAMP_CREDIT_DEBIT_SQL = `
INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
SELECT ?1, ?2, ?3, 'offering', ?4, ?5
WHERE (SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE user_id = ?2) >= ?6
AND NOT EXISTS (SELECT 1 FROM ledger WHERE id = ?1)
AND NOT EXISTS (SELECT 1 FROM orders WHERE id = ?4)
`;

export const LAMP_CREDIT_ORDER_SQL = `
INSERT INTO orders (
  id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
  product_id, cash_cents, credit_used, coupon_off, meta, expires_at
)
SELECT ?1, ?2, ?3, ?4, 0, 'paid', 'credits', ?1, ?5, ?3, 0, ?6, 0, ?7, ?8
WHERE EXISTS (SELECT 1 FROM ledger WHERE id = ?9 AND reason = 'offering')
AND NOT EXISTS (SELECT 1 FROM orders WHERE id = ?1)
`;

export const LAMP_CREDIT_OFFERING_SQL = `
INSERT INTO offerings (id, user_id, title, body, spend, likes, created_at)
SELECT ?1, ?2, ?3, ?4, ?5, 0, ?6
WHERE EXISTS (SELECT 1 FROM ledger WHERE id = ?7 AND reason = 'offering')
AND NOT EXISTS (SELECT 1 FROM offerings WHERE id = ?1)
`;

export const LAMP_CREDIT_ENTITLEMENT_SQL = `
INSERT INTO entitlements (user_id, kind, balance)
SELECT ?1, 'lamp', 1
WHERE EXISTS (SELECT 1 FROM ledger WHERE id = ?2 AND reason = 'offering')
ON CONFLICT(user_id, kind) DO UPDATE SET balance = balance + 1
`;

/** 已有待支付灯单用象筹补付尾款：扣剩余现金分等值的象筹，订单仍待支付且余额够才落账。 */
export const LAMP_PENDING_DEBIT_SQL = `
INSERT INTO ledger (id, user_id, delta, reason, ref, created_at)
SELECT ?1, ?2, ?3, 'offering', ?4, ?5
WHERE (SELECT COALESCE(SUM(delta), 0) FROM ledger WHERE user_id = ?2) >= ?6
AND EXISTS (
  SELECT 1 FROM orders
  WHERE id = ?4 AND user_id = ?2 AND status = 'pending'
    AND COALESCE(product_id, sku) IN ('lamp-month', 'lamp-hundred', 'lamp-year', 'lamp-life')
)
AND NOT EXISTS (SELECT 1 FROM ledger WHERE id = ?1)
`;

export const LAMP_PENDING_MARK_PAID_SQL = `
UPDATE orders
SET status = 'paid', provider = 'credits', provider_ref = id,
    credit_used = COALESCE(credit_used, 0) + COALESCE(cash_cents, amount_cents),
    cash_cents = 0
WHERE id = ?1 AND user_id = ?2 AND status = 'pending'
AND EXISTS (SELECT 1 FROM ledger WHERE id = ?3 AND reason = 'offering')
`;

/**
 * 象筹消耗（与现金收入分开统计）：已付订单抵扣/付清的象筹 credit_used，
 * 加上非灯单献案的 spend。灯的案 id 与订单 id 相同，已在订单里计过，不重复。
 * 现金收入只看 ADMIN_STATS_TOTALS_SQL 的 cash_cents，象筹付清 cash_cents=0 不计收入。
 */
export const ADMIN_CREDITS_SPENT_SQL = `
SELECT
  (SELECT COALESCE(SUM(COALESCE(credit_used, 0)), 0) FROM orders
   WHERE status = 'paid' AND created_at >= ?1)
  +
  (SELECT COALESCE(SUM(spend), 0) FROM offerings
   WHERE created_at >= ?1 AND id NOT IN (SELECT id FROM orders))
  AS credits
`;

/** 象筹来源构成：充值入账 / 后台调整 / 赠送签到 / 已消耗，分开记。?1 为 user_id，空串为全站。 */
export const CREDITS_BY_SOURCE_SQL = `
SELECT
  COALESCE(SUM(CASE WHEN reason IN ('topup', 'recharge') THEN delta ELSE 0 END), 0) AS recharge,
  COALESCE(SUM(CASE WHEN reason = 'adjust' THEN delta ELSE 0 END), 0) AS adjust,
  COALESCE(SUM(CASE WHEN reason IN ('signup', 'checkin', 'invite_in', 'invite_out', 'invite_spend') THEN delta ELSE 0 END), 0) AS grant_credits,
  COALESCE(-SUM(CASE WHEN reason IN ('offering', 'hold', 'hold_release') THEN delta ELSE 0 END), 0) AS spent
FROM ledger WHERE (?1 = '' OR user_id = ?1)
`;
