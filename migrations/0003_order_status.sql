-- 未支付超时改为「已过期」，和用户主动取消分开。
-- 旧表的状态检查只允许 pending / paid / cancelled，所以换成没有那条检查的新表。

CREATE TABLE orders_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  points INTEGER NOT NULL,
  status TEXT NOT NULL,
  provider TEXT,
  provider_ref TEXT,
  created_at INTEGER NOT NULL,
  product_id TEXT,
  cash_cents INTEGER,
  credit_used INTEGER DEFAULT 0,
  coupon_off INTEGER DEFAULT 0,
  meta TEXT,
  expires_at INTEGER
);

INSERT INTO orders_v2 (
  id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
  product_id, cash_cents, credit_used, coupon_off, meta, expires_at
)
SELECT
  id, user_id, sku, amount_cents, points, status, provider, provider_ref, created_at,
  product_id, cash_cents, credit_used, coupon_off, meta, expires_at
FROM orders;

DROP TABLE orders;
ALTER TABLE orders_v2 RENAME TO orders;
CREATE INDEX idx_orders_user ON orders (user_id, created_at);
