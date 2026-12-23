-- 手机号是否经过短信验证码核验。
-- 密码注册不再写入未验证手机号；短信登录/绑号成功后记为已验证。
-- 旧数据：没有密码的短信号视为已验证；带密码的旧手机号保持未验证，
-- 机主用短信验证码登录时收回该号，避免被抢注。

ALTER TABLE users ADD COLUMN phone_verified INTEGER NOT NULL DEFAULT 0;

UPDATE users
SET phone_verified = 1
WHERE phone IS NOT NULL
  AND (password_hash = '' OR password_hash IS NULL);
