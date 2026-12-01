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
