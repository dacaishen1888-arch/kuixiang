import { describe, expect, it } from 'vitest';
import { aliyunSmsSender, resendMailer, visionReader } from './channels.ts';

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
