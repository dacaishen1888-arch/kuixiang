-- 揆象账户。余额不是一列可写数字，而是 ledger.delta 的合计。
-- 引介每人只能兑现一次（user_id 唯一）。献词点赞一人一条。
-- 订单默认 pending。只有验签通过的 webhook 才能把它改成 paid。

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE invites (
  code TEXT PRIMARY KEY,
  inviter_id TEXT NOT NULL,
  uses_left INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE invite_redemptions (
  code TEXT NOT NULL,
  user_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (code, user_id)
);

CREATE TABLE ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('invite_in', 'invite_out', 'offering', 'recharge')),
  ref TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_ledger_user ON ledger(user_id, created_at);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  points INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'cancelled')),
  provider TEXT,
  provider_ref TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_orders_user ON orders(user_id, created_at);

CREATE TABLE offerings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  spend INTEGER NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_offerings_rank ON offerings(spend DESC, created_at ASC);

CREATE TABLE offering_likes (
  offering_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  PRIMARY KEY (offering_id, user_id)
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
