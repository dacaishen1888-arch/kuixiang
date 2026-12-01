import type { OrderRow } from './account-store.ts';
import { rsaSign, rsaVerify } from './pem.ts';

export type PayProvider = 'alipay' | 'wechat';

export type CheckoutStart = {
  order: OrderRow;
  provider: PayProvider;
  /** 付完后浏览器回到的本站地址。 */
  returnUrl: string;
  /** 服务商异步通知地址，必须是本站的 /api/recharge/webhook。 */
  notifyUrl: string;
  clientIp?: string;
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
  WECHAT_SERIAL_NO?: string;
  /** 微信支付平台证书公钥，只用于验异步通知。 */
  WECHAT_PLATFORM_PUBLIC_KEY?: string;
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
    wechat: Boolean(env.WECHAT_MCH_ID && env.WECHAT_APP_ID && env.WECHAT_API_V3_KEY && env.WECHAT_PRIVATE_KEY && env.WECHAT_SERIAL_NO),
  };
}

export type ProviderNotice =
  | { configured: false }
  | { configured: true; proof: { orderId: string; providerRef: string } | null };

export function compactOrderId(id: string): string {
  return id.replace(/-/g, '');
}

export function restoreOrderId(id: string): string {
  const compact = id.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(compact)) return id;
  return `${compact.slice(0, 8)}-${compact.slice(8, 12)}-${compact.slice(12, 16)}-${compact.slice(16, 20)}-${compact.slice(20)}`;
}

function shanghaiStamp(now: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '00';
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}:${pick('second')}`;
}

function yuan(cents: number): string {
  return (cents / 100).toFixed(2);
}

function payableCents(order: OrderRow): number {
  return order.cashCents > 0 ? order.cashCents : order.amountCents;
}

/**
 * 支付宝电脑网站支付。只拼出已签名的 https 收银台地址，不改订单。
 */
export async function createAlipayHostedUrl(env: PaymentEnv, input: CheckoutStart, now = Date.now()): Promise<string> {
  if (!env.ALIPAY_APP_ID || !env.ALIPAY_PRIVATE_KEY || !env.ALIPAY_PUBLIC_KEY) throw cashierNotReady('alipay');
  const cents = payableCents(input.order);
  if (cents <= 0) throw cashierNotReady('alipay');
  const params: Record<string, string> = {
    app_id: env.ALIPAY_APP_ID,
    method: 'alipay.trade.page.pay',
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: shanghaiStamp(now),
    version: '1.0',
    notify_url: input.notifyUrl,
    return_url: input.returnUrl,
    biz_content: JSON.stringify({
      out_trade_no: compactOrderId(input.order.id),
      total_amount: yuan(cents),
      subject: '揆象订单',
      product_code: 'FAST_INSTANT_TRADE_PAY',
    }),
  };
  const signContent = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
  params.sign = await rsaSign(env.ALIPAY_PRIVATE_KEY, signContent);
  const query = Object.keys(params).sort().map((key) => `${key}=${encodeURIComponent(params[key] ?? '')}`).join('&');
  return `https://openapi.alipay.com/gateway.do?${query}`;
}

export type WechatRequest = { url: string; headers: Record<string, string>; body: string };

/** 拼出微信 H5 下单请求。真正的地址只来自微信返回的 h5_url。 */
export async function buildWechatH5Request(env: PaymentEnv, input: CheckoutStart, nonce: string, timestamp: string): Promise<WechatRequest> {
  if (!env.WECHAT_MCH_ID || !env.WECHAT_APP_ID || !env.WECHAT_PRIVATE_KEY || !env.WECHAT_SERIAL_NO) throw cashierNotReady('wechat');
  const cents = payableCents(input.order);
  if (cents <= 0) throw cashierNotReady('wechat');
  const path = '/v3/pay/transactions/h5';
  const body = JSON.stringify({
    mchid: env.WECHAT_MCH_ID,
    appid: env.WECHAT_APP_ID,
    description: '揆象订单',
    out_trade_no: compactOrderId(input.order.id),
    notify_url: input.notifyUrl,
    amount: { total: cents, currency: 'CNY' },
    scene_info: { payer_client_ip: input.clientIp || '127.0.0.1', h5_info: { type: 'Wap' } },
  });
  const message = `POST\n${path}\n${timestamp}\n${nonce}\n${body}\n`;
  const signature = await rsaSign(env.WECHAT_PRIVATE_KEY, message);
  return {
    url: `https://api.mch.weixin.qq.com${path}`,
    body,
    headers: {
      Authorization: `WECHATPAY2-SHA256-RSA2048 mchid="${env.WECHAT_MCH_ID}",nonce_str="${nonce}",signature="${signature}",timestamp="${timestamp}",serial_no="${env.WECHAT_SERIAL_NO}"`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  };
}

/**
 * 向微信要 H5 收银台地址。只采用返回里的 https 链接，不改订单。
 */
export async function createWechatHostedUrl(env: PaymentEnv, input: CheckoutStart, fetcher: typeof fetch = fetch): Promise<string> {
  if (!cashierReady(env).wechat) throw cashierNotReady('wechat');
  const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const request = await buildWechatH5Request(env, input, nonce, String(Math.floor(Date.now() / 1000)));
  const response = await fetcher(request.url, { method: 'POST', headers: request.headers, body: request.body });
  if (!response.ok) {
    console.error(JSON.stringify({ message: 'wechat cashier failed', status: response.status }));
    throw cashierNotReady('wechat');
  }
  const payload = await response.json() as { h5_url?: string };
  if (!payload.h5_url?.startsWith('https://')) throw cashierNotReady('wechat');
  return payload.h5_url;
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
          return { mode: 'unconfigured', message: '收银台没有给出地址。订单保持待支付，象筹不会增加。' };
        }
        throw error;
      }
    },
  };
}

function alipaySignContent(params: URLSearchParams): string {
  return [...params.keys()]
    .filter((key) => key !== 'sign' && key !== 'sign_type' && params.get(key))
    .sort()
    .map((key) => `${key}=${params.get(key)}`)
    .join('&');
}

async function decryptWechatResource(apiV3Key: string, resource: { ciphertext?: string; nonce?: string; associated_data?: string }): Promise<string | null> {
  if (apiV3Key.length !== 32 || !resource.ciphertext || !resource.nonce) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(apiV3Key), 'AES-GCM', false, ['decrypt']);
  const binary = atob(resource.ciphertext);
  const data = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
  try {
    const clear = await crypto.subtle.decrypt({
      name: 'AES-GCM',
      iv: new TextEncoder().encode(resource.nonce),
      additionalData: new TextEncoder().encode(resource.associated_data ?? ''),
    }, key, data);
    return new TextDecoder().decode(clear);
  } catch {
    return null;
  }
}

/**
 * 把支付宝或微信的异步通知验签后收成 { orderId, providerRef }。
 * 密钥不齐返回 configured: false。验签失败或状态不是成功，proof 为 null，不入账。
 */
export async function readProviderNotice(request: Request, raw: string, env: PaymentEnv): Promise<ProviderNotice> {
  const wechatSig = request.headers.get('wechatpay-signature');
  if (wechatSig) {
    if (!env.WECHAT_API_V3_KEY || !env.WECHAT_PLATFORM_PUBLIC_KEY) return { configured: false };
    const timestamp = request.headers.get('wechatpay-timestamp') ?? '';
    const nonce = request.headers.get('wechatpay-nonce') ?? '';
    const verified = await rsaVerify(env.WECHAT_PLATFORM_PUBLIC_KEY, `${timestamp}\n${nonce}\n${raw}\n`, wechatSig).catch(() => false);
    if (!verified) return { configured: true, proof: null };
    let payload: { resource?: { ciphertext?: string; nonce?: string; associated_data?: string } };
    try {
      payload = JSON.parse(raw) as typeof payload;
    } catch {
      return { configured: true, proof: null };
    }
    const clear = await decryptWechatResource(env.WECHAT_API_V3_KEY, payload.resource ?? {});
    if (!clear) return { configured: true, proof: null };
    let notice: { out_trade_no?: string; transaction_id?: string; trade_state?: string };
    try {
      notice = JSON.parse(clear) as typeof notice;
    } catch {
      return { configured: true, proof: null };
    }
    if (notice.trade_state !== 'SUCCESS' || !notice.out_trade_no || !notice.transaction_id) return { configured: true, proof: null };
    return { configured: true, proof: { orderId: restoreOrderId(notice.out_trade_no), providerRef: notice.transaction_id } };
  }
  if (raw.includes('out_trade_no=') || raw.includes('trade_status=')) {
    if (!env.ALIPAY_PUBLIC_KEY) return { configured: false };
    const params = new URLSearchParams(raw);
    const sign = params.get('sign') ?? '';
    const verified = sign ? await rsaVerify(env.ALIPAY_PUBLIC_KEY, alipaySignContent(params), sign).catch(() => false) : false;
    if (!verified) return { configured: true, proof: null };
    const status = params.get('trade_status') ?? '';
    const outTradeNo = params.get('out_trade_no') ?? '';
    const tradeNo = params.get('trade_no') ?? '';
    if ((status !== 'TRADE_SUCCESS' && status !== 'TRADE_FINISHED') || !outTradeNo || !tradeNo) return { configured: true, proof: null };
    return { configured: true, proof: { orderId: restoreOrderId(outTradeNo), providerRef: tradeNo } };
  }
  return { configured: false };
}
