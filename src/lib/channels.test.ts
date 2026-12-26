import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { aliyunSmsSender, resendMailer, smsSender, tencentSmsRequest, tencentSmsSender, visionReader } from './channels.ts';

const ALIYUN = {
  ALIYUN_SMS_ACCESS_KEY_ID: 'id',
  ALIYUN_SMS_ACCESS_KEY_SECRET: 'secret',
  ALIYUN_SMS_SIGN_NAME: '揆象',
  ALIYUN_SMS_TEMPLATE_CODE: 'SMS_1',
};
const TENCENT = {
  TENCENT_SMS_SECRET_ID: 'AKIDtest',
  TENCENT_SMS_SECRET_KEY: 'tencent-secret',
  TENCENT_SMS_APP_ID: '1400000001',
  TENCENT_SMS_SIGN: '揆象',
  TENCENT_SMS_TEMPLATE_ID: '1234567',
};

describe('邮件、短信和解读', () => {
  it('没有密钥时不发送，页面也拿不到验证码', async () => {
    expect(resendMailer({})).toBeUndefined();
    expect(aliyunSmsSender({})).toBeUndefined();
    expect(visionReader({})).toBeUndefined();
  });

  it('邮件请求带验证码，但函数只返回是否发出', async () => {
    let seen = '';
    let auth = '';
    const send = resendMailer({ RESEND_API_KEY: 'rk', EMAIL_FROM: '揆象 <hi@kuixiang.test>' }, async (_url, init) => {
      seen = String(init?.body ?? '');
      auth = new Headers(init?.headers).get('authorization') ?? '';
      return new Response('{}', { status: 200 });
    });
    expect(await send?.('a@kuixiang.test', '246810')).toBe(true);
    expect(seen).toContain('246810');
    expect(auth).toBe('Bearer rk');
  });

  it('短信地址带签名，解读只转发模型原文', async () => {
    const send = aliyunSmsSender({
      ALIYUN_SMS_ACCESS_KEY_ID: 'id',
      ALIYUN_SMS_ACCESS_KEY_SECRET: 'secret',
      ALIYUN_SMS_SIGN_NAME: '揆象',
      ALIYUN_SMS_TEMPLATE_CODE: 'SMS_1',
    }, async (url) => {
      expect(String(url)).toContain('Action=SendSms');
      expect(String(url)).toContain('PhoneNumbers=13800138000');
      return new Response(JSON.stringify({ Code: 'OK' }));
    });
    expect(await send?.('13800138000', '135790')).toBe(true);
    const read = visionReader({ VISION_API_URL: 'https://vision.example/v1/chat/completions', VISION_API_KEY: 'vk' }, async () => new Response(JSON.stringify({ choices: [{ message: { content: '  掌纹偏深。  ' } }] })));
    expect(await read?.({ mode: 'palm', hand: '左', image: 'data:image/png;base64,YQ==' })).toEqual({ ready: true, text: '掌纹偏深。' });
    const empty = visionReader({ VISION_API_URL: 'https://vision.example/v1/chat/completions', VISION_API_KEY: 'vk' }, async () => new Response(JSON.stringify({ choices: [{ message: { content: '' } }] })));
    const blank = await empty?.({ mode: 'face', hand: '', image: 'data:image/png;base64,YQ==' });
    expect(blank?.ready).toBe(false);
    if (blank && !blank.ready) expect(blank.message).toContain('没有编造');
  });
});

describe('短信适配层', () => {
  it('未配置或 provider 写错时没有发送器，不悄悄换一家', () => {
    expect(smsSender({})).toBeUndefined();
    expect(tencentSmsSender({})).toBeUndefined();
    expect(smsSender({ SMS_PROVIDER: 'unknown', ...ALIYUN, ...TENCENT })).toBeUndefined();
    // 指定腾讯云但只配了阿里云：当未开通，不回退。
    expect(smsSender({ SMS_PROVIDER: 'tencent', ...ALIYUN })).toBeUndefined();
    expect(smsSender({ SMS_PROVIDER: 'aliyun', ...TENCENT })).toBeUndefined();
    // 缺一项也不算配齐。
    expect(smsSender({ SMS_PROVIDER: 'tencent', ...TENCENT, TENCENT_SMS_TEMPLATE_ID: undefined })).toBeUndefined();
    expect(smsSender({ ...ALIYUN })).toBeTypeOf('function');
    expect(smsSender({ ...TENCENT })).toBeTypeOf('function');
    expect(smsSender({ SMS_PROVIDER: ' Tencent ', ...ALIYUN, ...TENCENT })).toBeTypeOf('function');
  });

  it('腾讯云请求带 TC3 签名，签名可独立复算', async () => {
    const timestamp = 1_700_000_000;
    const signed = await tencentSmsRequest(TENCENT, '13800138000', '246810', timestamp);
    expect(signed.url).toBe('https://sms.tencentcloudapi.com/');
    expect(signed.headers['X-TC-Action']).toBe('SendSms');
    expect(signed.headers['X-TC-Version']).toBe('2021-01-11');
    expect(signed.headers['X-TC-Timestamp']).toBe(String(timestamp));
    const body = JSON.parse(signed.body) as Record<string, unknown>;
    expect(body.PhoneNumberSet).toEqual(['+8613800138000']);
    expect(body.SmsSdkAppId).toBe('1400000001');
    expect(body.SignName).toBe('揆象');
    expect(body.TemplateId).toBe('1234567');
    expect(body.TemplateParamSet).toEqual(['246810']);
    expect(signed.body).not.toContain('tencent-secret');

    // 用 node:crypto 按 TC3 规范重算一遍，和实现对上。
    const sha = (text: string) => createHash('sha256').update(text).digest('hex');
    const hmac = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text).digest();
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
    const canonical = ['POST', '/', '', 'content-type:application/json; charset=utf-8\nhost:sms.tencentcloudapi.com\n', 'content-type;host', sha(signed.body)].join('\n');
    const scope = `${date}/sms/tc3_request`;
    const toSign = ['TC3-HMAC-SHA256', String(timestamp), scope, sha(canonical)].join('\n');
    const signingKey = hmac(hmac(hmac(`TC3${TENCENT.TENCENT_SMS_SECRET_KEY}`, date), 'sms'), 'tc3_request');
    const expected = createHmac('sha256', signingKey).update(toSign).digest('hex');
    expect(signed.headers.Authorization).toBe(
      `TC3-HMAC-SHA256 Credential=${TENCENT.TENCENT_SMS_SECRET_ID}/${scope}, SignedHeaders=content-type;host, Signature=${expected}`,
    );
  });

  it('腾讯云只认 SendStatusSet 的 Ok，其余都算没发出', async () => {
    const ok = tencentSmsSender(TENCENT, async (url, init) => {
      expect(String(url)).toBe('https://sms.tencentcloudapi.com/');
      expect(init?.method).toBe('POST');
      return new Response(JSON.stringify({ Response: { SendStatusSet: [{ Code: 'Ok', Message: 'send success' }] } }));
    });
    expect(await ok?.('13800138000', '135790')).toBe(true);
    const rejected = tencentSmsSender(TENCENT, async () => new Response(JSON.stringify({
      Response: { SendStatusSet: [{ Code: 'LimitExceeded.PhoneNumberDailyLimit', Message: 'daily limit' }] },
    })));
    expect(await rejected?.('13800138000', '135790')).toBe(false);
    const errored = tencentSmsSender(TENCENT, async () => new Response(JSON.stringify({
      Response: { Error: { Code: 'AuthFailure.SignatureFailure', Message: 'bad signature' } },
    })));
    expect(await errored?.('13800138000', '135790')).toBe(false);
  });
});
