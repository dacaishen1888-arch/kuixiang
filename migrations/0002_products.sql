-- 象筹改为抵扣，不再用充值入账。
-- 密码列保持可空字符串：空字符串表示验证码账户，没有密码。

ALTER TABLE users ADD COLUMN invited_by TEXT;

ALTER TABLE orders ADD COLUMN product_id TEXT;
ALTER TABLE orders ADD COLUMN cash_cents INTEGER;
ALTER TABLE orders ADD COLUMN credit_used INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN coupon_off INTEGER DEFAULT 0;
ALTER TABLE orders ADD COLUMN meta TEXT;
ALTER TABLE orders ADD COLUMN expires_at INTEGER;

CREATE TABLE ledger_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref TEXT,
  created_at INTEGER NOT NULL
);

INSERT INTO ledger_v2 (id, user_id, delta, reason, ref, created_at)
SELECT id, user_id, delta, reason, ref, created_at FROM ledger;

DROP TABLE ledger;
ALTER TABLE ledger_v2 RENAME TO ledger;
CREATE INDEX idx_ledger_user ON ledger(user_id, created_at);

CREATE TABLE coupons (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  off_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  order_id TEXT,
  UNIQUE (user_id, name)
);

CREATE TABLE otp_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);

CREATE TABLE entitlements (
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  balance INTEGER NOT NULL,
  PRIMARY KEY (user_id, kind)
);

CREATE TABLE checkins (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, day)
);
