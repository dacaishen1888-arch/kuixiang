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

事项单（解梦、灵签、牌钥、祈福灯等）使用同一套订单和收银台。手相、面相即使订单已支付，`/api/palm/report` 仍返回 `ready: false`。

### 以后要接支付宝或微信时

只改两处，不用重做页面：

1. `src/lib/payments.ts` 里的 `createAlipayHostedUrl` 或 `createWechatHostedUrl`。用对应私钥签托管收银台，返回 `https://` 地址。不要在这两个函数里改订单状态。
2. 若服务商通知不是上面的 HMAC 正文，在同一个文件里把通知验签后整理成 `{ orderId, providerRef }`，再交给现有的 webhook 结算。结算函数已经在 `settleOrder`。

`functions/api/[[path]].ts` 已经调用 `checkoutFor(env)`，一般不用再改。

密钥用 `wrangler pages secret put` 写入，名字如下，值不要进仓库：

| 名称 | 用途 |
| --- | --- |
| `PAYMENT_WEBHOOK_SECRET` | 本站 webhook 的 HMAC 密钥 |
| `ALIPAY_APP_ID` | 支付宝应用号 |
| `ALIPAY_PRIVATE_KEY` | 支付宝应用私钥 |
| `ALIPAY_PUBLIC_KEY` | 支付宝公钥，用来验通知 |
| `WECHAT_MCH_ID` | 微信商户号 |
| `WECHAT_APP_ID` | 微信应用号 |
| `WECHAT_API_V3_KEY` | 微信 APIv3 密钥 |
| `WECHAT_PRIVATE_KEY` | 微信商户私钥 |

通知地址填 `https://<你的域名>/api/recharge/webhook`。付完跳回 `https://<你的域名>/recharge?order=<订单号>`。

## 事项

解梦、灵签、牌钥等仍在各自页面下单，走上面的同一条收银台。

## 登录

- 邮箱可以只用 6 位验证码，不必设密码。没有密码的账户不显示「修改密码」。
- 邮件发送器未配置时，获取验证码返回 501，不登录，也不在页面上显示验证码。
- 密码注册仍然可用。手机号只作登录名，没有短信。

## 还没接上

- D1 的 `database_id` 仍是占位。要先跑 `migrations/0001_accounts.sql` 和 `migrations/0002_products.sql`，并设置 `SESSION_SECRET`。
- 验证码邮件还没有接。支付宝和微信的密钥位已经留好，但 `createAlipayHostedUrl` 与 `createWechatHostedUrl` 仍会拒绝跳转。不要把待支付显示成已付款。
- 手相、面相没有模型。
- Windows 安装包没有这些接口。

不要从这里执行部署。
