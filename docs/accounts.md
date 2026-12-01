# 账户、象筹与事项订单

排盘仍在浏览器里完成，不上传出生时间。

## 象筹

象筹可以抵扣事项，也可以按档充值。不能转让，不能提现。

- 100 象筹抵 1 元，一单最多抵 60%。充值档本身不能再用象筹或券抵扣。
- 和优惠券不能同时用。抵扣按实付前的标价计算，好友分成只看付清后的现金部分。
- 来源：注册赠送 20、每日签到 10、引介成功（新账户 30、邀请人 15）、好友实付金额的一成，以及充值档付清后的入账。
- 事项单若选用象筹，会先冻结。三十分钟未支付则订单改为已过期，冻结退回。

## 充值与收银台

充值页可以选择「一札 / 一函 / 一案」。确认后会写入一张待支付订单，余额不变。支付宝和微信支付走同一个下单接口，区别只在 `provider`。

打开收银台：`POST /api/recharge/cashier`，正文 `{ "orderId", "provider": "alipay" | "wechat" }`。密钥不齐，或签名函数还没接上时，返回 **501**，订单仍是待支付。页面会写明收银台尚未接通，不会显示支付成功。

入账只发生在 `POST /api/recharge/webhook`：

- 请求头 `X-Kuixiang-Signature` 是原始正文的 HMAC-SHA256（十六进制），密钥是 `PAYMENT_WEBHOOK_SECRET`。
- 正文 `{ "orderId": "...", "providerRef": "服务商单号" }`。正文里自报的点数会被忽略。
- 同一订单只结算一次。充值档按档位加上象筹；事项单则发放对应次数，不把价款再换成象筹。
- 过期订单不会被结算。

事项单（解梦、灵签、牌钥、祈福灯等）使用同一套订单和收银台。手相、面相在没有 `VISION_API_URL` 和 `VISION_API_KEY` 时，`/api/palm/report` 返回 `ready: false`。接上之后只转发模型原文，失败也不编造报告。

支付宝和微信的下单、验通知已经写在 `src/lib/payments.ts`。密钥缺任何一项时，`POST /api/recharge/cashier` 返回 501，页面仍是「收银台尚未接通」，订单保持待支付。密钥齐了之后，支付宝会签出 `https://openapi.alipay.com/gateway.do` 的页面支付地址；微信会请求 H5 下单并只采用返回的 `https://` 地址。这两个函数都不改订单状态。

服务商如果把通知直接打到 `/api/recharge/webhook`，而不是本站 HMAC 正文，`readProviderNotice` 会先验签，再收成 `{ orderId, providerRef }`，最后仍只走 `settleOrder`。支付宝要 `trade_status` 为 `TRADE_SUCCESS` 或 `TRADE_FINISHED`。微信要 `trade_state` 为 `SUCCESS`，并用平台公钥验签名、用 APIv3 密钥解密。验不过就不入账。

本站自己的 HMAC 通知仍然可用：头 `X-Kuixiang-Signature`，正文 `{ "orderId", "providerRef" }`。

通知地址填 `https://<你的域名>/api/recharge/webhook`。付完跳回 `https://<你的域名>/recharge?order=<订单号>`。

私钥请用 PKCS#8 PEM（`BEGIN PRIVATE KEY`）。若控制台给的是 `BEGIN RSA PRIVATE KEY`，代码也会包一层再导入。一行密钥里的 `\n` 会被还原成换行。

### 数据库

`wrangler.toml` 里的 `database_id` 是已经建好的 D1 `kuixiang`：`e101f63f-1e1c-4aaa-bdb7-e5fb4e7377d1`（APAC）。绑定名是 `DB`。迁移 `0001_accounts.sql`、`0002_products.sql`、`0003_order_status.sql` 已在该空库上应用。不要重建或删除这个库。

部署前仍须设置 `SESSION_SECRET`。不要把任何密钥写进仓库，也不要从这次改动里执行部署。

```bash
wrangler pages secret put SESSION_SECRET
```

### 密钥

用 `wrangler pages secret put <名字>` 写入。缺了对应的一组，那个通道就保持未接通。

| 名称 | 用途 |
| --- | --- |
| `SESSION_SECRET` | 登录会话。未设置时账户接口 503 |
| `PAYMENT_WEBHOOK_SECRET` | 本站 HMAC 通知 |
| `ALIPAY_APP_ID` | 支付宝应用号 |
| `ALIPAY_PRIVATE_KEY` | 支付宝应用私钥 |
| `ALIPAY_PUBLIC_KEY` | 支付宝公钥，验异步通知 |
| `WECHAT_MCH_ID` | 微信商户号 |
| `WECHAT_APP_ID` | 微信应用号 |
| `WECHAT_API_V3_KEY` | 微信 APIv3 密钥，32 位，用来解密通知 |
| `WECHAT_PRIVATE_KEY` | 微信商户私钥 |
| `WECHAT_SERIAL_NO` | 商户证书序列号 |
| `WECHAT_PLATFORM_PUBLIC_KEY` | 微信支付平台公钥，验通知 |
| `RESEND_API_KEY` | Resend 发信 |
| `EMAIL_FROM` | 发件人，例如 `揆象 <hi@你的域名>` |
| `ALIYUN_SMS_ACCESS_KEY_ID` | 阿里云短信 |
| `ALIYUN_SMS_ACCESS_KEY_SECRET` | 阿里云短信密钥 |
| `ALIYUN_SMS_SIGN_NAME` | 短信签名 |
| `ALIYUN_SMS_TEMPLATE_CODE` | 短信模板，变量名为 `code` |
| `VISION_API_URL` | 兼容对话补全的视觉接口地址 |
| `VISION_API_KEY` | 视觉接口密钥 |
| `VISION_MODEL` | 可选，默认 `gpt-4o-mini` |

邮件未配置时，获取验证码返回 501，不登录，页面不显示验证码。短信未配置时同样返回 501，手机号仍可作密码登录名。视觉密钥未配置时，相手接口 `ready` 为 false，不编造报告。

## 事项

解梦、灵签、牌钥等仍在各自页面下单，走上面的同一条收银台。

## 登录

- 邮箱可以只用 6 位验证码，不必设密码。没有密码的账户不显示「修改密码」。
- 邮件发送器配置了 `RESEND_API_KEY` 和 `EMAIL_FROM` 之后，验证码会经 Resend 发出。未配置时返回 501，不登录，页面不显示验证码。
- 密码注册仍然可用。短信配置了阿里云四项密钥后，手机验证码才会发出；否则返回 501，手机号仍只是密码登录名。

## 还没接上

- `SESSION_SECRET` 还没有写入 Pages。没有它，线上账户接口会 503。不要把生成的密钥提交进仓库。
- 支付、邮件、短信、视觉的密钥都还没有写入。通道会保持未接通，直到按上面的名字设置。
- Windows 安装包没有这些接口。

不要从这里执行部署。
