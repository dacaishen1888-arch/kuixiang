import { handleAccountRequest } from '../../src/lib/account-api.ts';
import { checkoutFor, type PaymentEnv } from '../../src/lib/payments.ts';
import { createD1Store, type D1Database } from '../d1-store.ts';

type Env = PaymentEnv & {
  DB?: D1Database;
  SESSION_SECRET?: string;
  /** 只放在 Worker 密钥里，不要写进仓库。未设置时 webhook 一律拒绝，不会入账。 */
  PAYMENT_WEBHOOK_SECRET?: string;
};

function unconfigured(): Response {
  console.error(JSON.stringify({ message: 'account service unconfigured' }));
  return Response.json(
    { error: 'unconfigured', message: '账户服务还没有绑定数据库。排盘不受影响。' },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  );
}

/**
 * Pages Function：/api/*
 * 收银台用 checkoutFor(env)。密钥齐了之后，只改 payments.ts 里的两个地址函数。
 * 不要在这里根据浏览器请求把订单改成已支付。
 */
export const onRequest = async (context: { request: Request; env: Env }): Promise<Response> => {
  if (!context.env.DB || !context.env.SESSION_SECRET) return unconfigured();
  return handleAccountRequest(context.request, {
    store: createD1Store(context.env.DB),
    pepper: context.env.SESSION_SECRET,
    paymentSecret: context.env.PAYMENT_WEBHOOK_SECRET,
    now: () => Date.now(),
    // WebCrypto PBKDF2。2 万次是为了留在 Worker 的 CPU 时间里；限流一起挡住在线猜测。
    iterations: 20_000,
    checkout: checkoutFor(context.env),
  });
};
