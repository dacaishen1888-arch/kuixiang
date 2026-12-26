-- 后台内容覆盖与管理员操作日志。只新增表，不改现有表结构与数据。
-- content_overrides：key 是内置内容键（签诗 lot.<id>.<字段>、页面文案 page.<页>.<...> 等），
-- value 为覆盖文本；删行即回退内置默认值，前台读不到覆盖也回退内置。
-- admin_audit_log：充值调整/封禁解封/重置密码/改内容/建用户都记一行，
-- detail 是 JSON 字符串，绝不放密码等秘密。

CREATE TABLE IF NOT EXISTS content_overrides (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_time ON admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_actor ON admin_audit_log(actor_id, created_at DESC);
