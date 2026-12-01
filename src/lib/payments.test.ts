import { describe, expect, it } from 'vitest';
import { importRsaPrivateKey, rsaSign, rsaVerify } from './pem.ts';
import {
  buildWechatH5Request,
  cashierReady,
  checkoutFor,
  createAlipayHostedUrl,
  createWechatHostedUrl,
  readProviderNotice,
  restoreOrderId,
  type CheckoutStart,
} from './payments.ts';
import type { OrderRow } from './account-store.ts';

async function pair() {
  const key = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('pkcs8', key.privateKey);
  const pub = await crypto.subtle.exportKey('spki', key.publicKey);
  const pem = (label: string, bytes: ArrayBuffer) => {
    const body = btoa(String.fromCharCode(...new Uint8Array(bytes))).match(/.{1,64}/g)?.join('\n');
    return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----`;
  };
  return { privateKey: pem('PRIVATE KEY', priv), publicKey: pem('PUBLIC KEY', pub) };
}

function order(): OrderRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'user',
    sku: 'pack-note',
    productId: 'pack-note',
    amountCents: 600,
    points: 0,
    cashCents: 600,
    creditUsed: 0,
    couponOffCents: 0,
    meta: '',
    expiresAt: 0,
    status: 'pending',
    provider: null,
    providerRef: null,
    createdAt: 1,
  };
}

function start(): CheckoutStart {
  return { order: order(), provider: 'alipay', returnUrl: 'https://kuixiang.test/recharge', notifyUrl: 'https://kuixiang.test/api/recharge/webhook', clientIp: '203.0.113.8' };
}

describe('收银台', () => {
  it('密钥不齐时不跳转，也不改订单', async () => {
    const sample = start();
    const result = await checkoutFor({}).start(sample);
    expect(result.mode).toBe('unconfigured');
    if (result.mode === 'unconfigured') expect(result.message).toContain('尚未接通');
    expect(sample.order.status).toBe('pending');
    expect(cashierReady({})).toEqual({ alipay: false, wechat: false });
  });

  it('支付宝地址带签名且可以验过，订单仍是待支付', async () => {
    const keys = await pair();
    const sample = start();
    const url = await createAlipayHostedUrl({ ALIPAY_APP_ID: 'app', ALIPAY_PRIVATE_KEY: keys.privateKey, ALIPAY_PUBLIC_KEY: keys.publicKey }, sample, Date.UTC(2026, 4, 2, 2, 0, 0));
    expect(url.startsWith('https://openapi.alipay.com/gateway.do?')).toBe(true);
    const params = new URL(url).searchParams;
    expect(params.get('method')).toBe('alipay.trade.page.pay');
    const sign = params.get('sign') ?? '';
    params.delete('sign');
    const content = [...params.keys()].filter((key) => params.get(key)).sort().map((key) => `${key}=${params.get(key)}`).join('&');
    expect(await rsaVerify(keys.publicKey, content, sign)).toBe(true);
    expect(sample.order.status).toBe('pending');
    const body = params.get('biz_content') ?? '';
    const signed = new URLSearchParams(body.includes('out_trade_no') ? `out_trade_no=${JSON.parse(body).out_trade_no}&trade_no=ali-1&trade_status=TRADE_SUCCESS` : '');
    const noticeBody = `${[...signed.keys()].sort().map((key) => `${key}=${signed.get(key)}`).join('&')}`;
    const noticeSign = await rsaSign(keys.privateKey, noticeBody);
    const raw = `${noticeBody}&sign=${encodeURIComponent(noticeSign)}&sign_type=RSA2`;
    const notice = await readProviderNotice(new Request('https://kuixiang.test/api/recharge/webhook', { method: 'POST', body: raw }), raw, { ALIPAY_PUBLIC_KEY: keys.publicKey });
    expect(notice).toEqual({ configured: true, proof: { orderId: restoreOrderId('11111111111141118111111111111111'), providerRef: 'ali-1' } });
    const bad = await readProviderNotice(new Request('https://kuixiang.test/api/recharge/webhook', { method: 'POST', body: `${noticeBody}&sign=YQ==` }), `${noticeBody}&sign=YQ==`, { ALIPAY_PUBLIC_KEY: keys.publicKey });
    expect(bad).toEqual({ configured: true, proof: null });
  });

  it('微信只接受 https 收银台地址', async () => {
    const keys = await pair();
    const env = { WECHAT_MCH_ID: 'mch', WECHAT_APP_ID: 'wx', WECHAT_API_V3_KEY: '12345678901234567890123456789012', WECHAT_PRIVATE_KEY: keys.privateKey, WECHAT_SERIAL_NO: 'SERIAL' };
    const built = await buildWechatH5Request(env, { ...start(), provider: 'wechat' }, 'nonce', '1700000000');
    expect(built.url).toBe('https://api.mch.weixin.qq.com/v3/pay/transactions/h5');
    expect(await rsaVerify(keys.publicKey, `POST\n/v3/pay/transactions/h5\n1700000000\nnonce\n${built.body}\n`, /signature="([^"]+)"/.exec(built.headers.Authorization)?.[1] ?? '')).toBe(true);
    const url = await createWechatHostedUrl(env, { ...start(), provider: 'wechat' }, async () => new Response(JSON.stringify({ h5_url: 'https://wx.tenpay.com/pay' })));
    expect(url).toBe('https://wx.tenpay.com/pay');
    await expect(createWechatHostedUrl(env, { ...start(), provider: 'wechat' }, async () => new Response(JSON.stringify({ h5_url: 'weixin://pay' })))).rejects.toThrow();
    expect(await importRsaPrivateKey(keys.privateKey)).toBeTruthy();
  });
});
