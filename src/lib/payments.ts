import type { OrderRow } from './account-store.ts';

export type PayProvider = 'alipay' | 'wechat';

export type CheckoutStart = {
  order: OrderRow;
  provider: PayProvider;
  /** 付完后浏览器回到的本站地址。 */
  returnUrl: string;
  /** 服务商异步通知地址，必须是本站的 /api/recharge/webhook。 */
  notifyUrl: string;
};

export type CheckoutResult =
  | { mode: 'unconfigured'; message: string }
  | { mode: 'redirect'; url: string };

/**
 * 收银台适配器。
 * start 只负责拿出托管收银台地址。它不能把订单改成已支付，也不能给象筹。
 */
export type PaymentCheckout = {
  readonly provider: 'none' | PayProvider;
  start(input: CheckoutStart): Promise<CheckoutResult>;
};

export const CASHIER_UNAVAILABLE = '收银台尚未接通。订单保持待支付，象筹不会增加。';

export const unconfiguredCheckout: PaymentCheckout = {
  provider: 'none',
  async start() {
    return { mode: 'unconfigured', message: CASHIER_UNAVAILABLE };
  },
};

/** 只放密钥名。值由 Wrangler secret 注入，不要写进仓库。 */
export type PaymentEnv = {
  ALIPAY_APP_ID?: string;
  ALIPAY_PRIVATE_KEY?: string;
  ALIPAY_PUBLIC_KEY?: string;
  WECHAT_MCH_ID?: string;
  WECHAT_APP_ID?: string;
  WECHAT_API_V3_KEY?: string;
  WECHAT_PRIVATE_KEY?: string;
};

export function cashierNotReady(providerName: PayProvider): Error {
  const error = new Error(providerName);
  error.name = 'CashierNotReady';
  return error;
}

function isCashierNotReady(error: unknown): error is Error {
  return error instanceof Error && error.name === 'CashierNotReady';
}

export function cashierReady(env: PaymentEnv): { alipay: boolean; wechat: boolean } {
  return {
    alipay: Boolean(env.ALIPAY_APP_ID && env.ALIPAY_PRIVATE_KEY && env.ALIPAY_PUBLIC_KEY),
    wechat: Boolean(env.WECHAT_MCH_ID && env.WECHAT_APP_ID && env.WECHAT_API_V3_KEY && env.WECHAT_PRIVATE_KEY),
  };
}

/**
 * 接支付宝时只改这个函数：用应用私钥签 page pay，返回 https 收银台地址。
 * 不要在这里改订单状态。
 */
export async function createAlipayHostedUrl(_env: PaymentEnv, _input: CheckoutStart): Promise<string> {
  throw cashierNotReady('alipay');
}

/**
 * 接微信支付时只改这个函数：用商户私钥签 Native 或 H5 下单，返回 https 收银台地址。
 * 不要在这里改订单状态。
 */
export async function createWechatHostedUrl(_env: PaymentEnv, _input: CheckoutStart): Promise<string> {
  throw cashierNotReady('wechat');
}

export function checkoutFor(env: PaymentEnv): PaymentCheckout {
  const ready = cashierReady(env);
  const provider: PaymentCheckout['provider'] = ready.alipay ? 'alipay' : ready.wechat ? 'wechat' : 'none';
  return {
    provider,
    async start(input) {
      const enabled = input.provider === 'alipay' ? ready.alipay : ready.wechat;
      if (!enabled) {
        return {
          mode: 'unconfigured',
          message: input.provider === 'alipay'
            ? '支付宝收银台尚未接通。订单保持待支付，象筹不会增加。'
            : '微信支付收银台尚未接通。订单保持待支付，象筹不会增加。',
        };
      }
      try {
        const url = input.provider === 'alipay'
          ? await createAlipayHostedUrl(env, input)
          : await createWechatHostedUrl(env, input);
        if (!url.startsWith('https://')) return { mode: 'unconfigured', message: CASHIER_UNAVAILABLE };
        return { mode: 'redirect', url };
      } catch (error) {
        if (isCashierNotReady(error)) {
          return {
            mode: 'unconfigured',
            message: error.message === 'alipay'
              ? '支付宝签名尚未接上。订单保持待支付，象筹不会增加。'
              : '微信支付签名尚未接上。订单保持待支付，象筹不会增加。',
          };
        }
        throw error;
      }
    },
  };
}
