# 账户、引介、象筹、献案

排盘仍在浏览器里完成，不上传出生时间。这一层只负责可选的账户。

## 这次已经接上的

- 邮箱或手机号加密码注册、登录、退出。会话是 HttpOnly cookie，库里只存令牌散列。
- 密码用 WebCrypto PBKDF2（Worker 里 2 万次，配合地址限流）。不保存明文。
- 引介码链接形如 `/account?invite=XXXXXXXX`。新账户 +30 象筹，邀请人 +15。每人最多 3 枚码，每枚 5 次。同一账户只能兑现一次，不能用自己的码。注册本身不赠送象筹。
- 象筹余额是 `ledger.delta` 的合计，没有可写的余额列。献案扣款带余额条件，不够则整笔记不落。
- 献案按单条花费排序，附称号、点赞和打码后的名字。称号只看献案累计花费。
- 充值页展示价目，并可以写下状态为 `pending` 的订单。结账适配器是 `unconfiguredCheckout`，不返回成功，也不改余额。
- Webhook `POST /api/recharge/webhook` 只有在配置了 `PAYMENT_WEBHOOK_SECRET` 且 `X-Kuixiang-Signature` 为 HMAC-SHA256 时才会入账，而且同一订单只入账一次。页面不会调用这个接口。未配置密钥时返回 501。

## 还没有接上的

- 没有绑定真实的 D1。`wrangler.toml` 里的 `database_id` 是占位，不能拿去部署。
- 没有设置 `SESSION_SECRET`。缺数据库或缺这枚密钥时，`/api/*` 返回 503，页面说明服务未接通。
- 没有短信验证码。手机号只是登录名。
- 没有邮件验证。
- 没有支付宝、微信或其他服务商收银台。不要把待支付订单展示成已付款。
- Windows 安装包只打开本地页面，没有这个接口。

## 支付要接上时

1. 在 `functions/api/[[path]].ts` 把 `unconfiguredCheckout` 换成会返回服务商托管收银台地址的适配器。不要在创建订单时把状态写成 `paid`。
2. 让服务商把验签通知打到 `/api/recharge/webhook`。如果签名算法不是 HMAC-SHA256，替换 `verify` 那一段，仍要先验签再调用 `settleOrder`。
3. `PAYMENT_WEBHOOK_SECRET` 用 `wrangler pages secret put` 写入，不要提交。
4. 入账点数以订单行上的 `points` 为准，忽略通知正文里自报的点数。

## 防滥用

- 注册、登录、生成引介码按 `CF-Connecting-IP` 的散列限流。不使用可伪造的 `X-Forwarded-For`。
- 新账户零余额，引介一人一次，避免批量注册刷献案。
- 点赞以 `(offering_id, user_id)` 为主键。
- 改状态的请求要求 `application/json`，并拒绝带有不匹配 `Origin` 的提交。
- 请求正文限制在 8000 字节。密码超过 72 位在散列前拒绝，避免占满 Worker CPU。
- 日志只记路径和错误名，不记密码、令牌或完整邮箱。

## 本地

接口在 Pages Functions：`functions/api/[[path]].ts`。表结构在 `migrations/0001_accounts.sql`。

绑定数据库并写入 `SESSION_SECRET` 之后，才可以用 Wrangler 起带 D1 的本地页。没有绑定时，页面应显示「未接通」，而不是假装登录成功。本仓库的测试用内存存储核对同一套规则，不连接真实 D1。

不要从这里执行 `wrangler pages deploy`。
