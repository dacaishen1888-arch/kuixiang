export type MailEnv = { RESEND_API_KEY?: string; EMAIL_FROM?: string };
/**
 * 短信配置只从环境变量读，密钥不写进仓库。
 * SMS_PROVIDER=aliyun | tencent 选通道；未设置时按已配置的一家自动选（先阿里云，后腾讯云）。
 * 两家都没配齐时 smsSender 返回 undefined，接口回 sms_unconfigured（短信暂未开通）。
 * 模板参数只有验证码一位：阿里云模板变量 {code}，腾讯云模板参数 {1}。
 */
export type SmsEnv = {
  SMS_PROVIDER?: string;
  ALIYUN_SMS_ACCESS_KEY_ID?: string;
  ALIYUN_SMS_ACCESS_KEY_SECRET?: string;
  ALIYUN_SMS_SIGN_NAME?: string;
  ALIYUN_SMS_TEMPLATE_CODE?: string;
  TENCENT_SMS_SECRET_ID?: string;
  TENCENT_SMS_SECRET_KEY?: string;
  TENCENT_SMS_APP_ID?: string;
  TENCENT_SMS_SIGN?: string;
  TENCENT_SMS_TEMPLATE_ID?: string;
  /** 可选，默认 ap-guangzhou。 */
  TENCENT_SMS_REGION?: string;
};

export type SmsSender = (phone: string, code: string) => Promise<boolean>;
export type VisionEnv = { VISION_API_URL?: string; VISION_API_KEY?: string; VISION_MODEL?: string };

export type VisionRequest = { mode: 'palm' | 'face'; hand: string; image: string };
export type VisionResult = { ready: true; text: string } | { ready: false; message: string };

const VISION_OFF = '解读模型尚未接通，没有生成报告。';

export function resendMailer(env: MailEnv, fetcher: typeof fetch = fetch): ((email: string, code: string) => Promise<boolean>) | undefined {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return undefined;
  return async (email, code) => {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject: '揆象验证码',
        text: `验证码 ${code}，10 分钟内有效。如果不是你本人操作，请忽略这封邮件。`,
      }),
    });
    if (!response.ok) console.error(JSON.stringify({ message: 'resend failed', status: response.status }));
    return response.ok;
  };
}

function smsEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%7E/g, '~');
}

export async function aliyunSmsQuery(env: SmsEnv, phone: string, code: string, nonce: string, timestamp: string): Promise<string> {
  if (!env.ALIYUN_SMS_ACCESS_KEY_ID || !env.ALIYUN_SMS_ACCESS_KEY_SECRET || !env.ALIYUN_SMS_SIGN_NAME || !env.ALIYUN_SMS_TEMPLATE_CODE) {
    throw new Error('sms');
  }
  const params: Record<string, string> = {
    AccessKeyId: env.ALIYUN_SMS_ACCESS_KEY_ID,
    Action: 'SendSms',
    Format: 'JSON',
    PhoneNumbers: phone,
    RegionId: 'cn-hangzhou',
    SignName: env.ALIYUN_SMS_SIGN_NAME,
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: nonce,
    SignatureVersion: '1.0',
    TemplateCode: env.ALIYUN_SMS_TEMPLATE_CODE,
    TemplateParam: JSON.stringify({ code }),
    Timestamp: timestamp,
    Version: '2017-05-25',
  };
  const canonical = Object.keys(params).sort().map((key) => `${smsEncode(key)}=${smsEncode(params[key] ?? '')}`).join('&');
  const toSign = `GET&${smsEncode('/')}&${smsEncode(canonical)}`;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${env.ALIYUN_SMS_ACCESS_KEY_SECRET}&`), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(toSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return `https://dysmsapi.aliyuncs.com/?${canonical}&Signature=${smsEncode(signature)}`;
}

export function aliyunSmsSender(env: SmsEnv, fetcher: typeof fetch = fetch): SmsSender | undefined {
  if (!env.ALIYUN_SMS_ACCESS_KEY_ID || !env.ALIYUN_SMS_ACCESS_KEY_SECRET || !env.ALIYUN_SMS_SIGN_NAME || !env.ALIYUN_SMS_TEMPLATE_CODE) return undefined;
  return async (phone, code) => {
    const nonce = crypto.randomUUID();
    const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const url = await aliyunSmsQuery(env, phone, code, nonce, timestamp);
    const response = await fetcher(url);
    if (!response.ok) {
      console.error(JSON.stringify({ message: 'sms failed', status: response.status }));
      return false;
    }
    const payload = await response.json() as { Code?: string };
    return payload.Code === 'OK';
  };
}

function tencentConfigured(env: SmsEnv): boolean {
  return Boolean(env.TENCENT_SMS_SECRET_ID && env.TENCENT_SMS_SECRET_KEY && env.TENCENT_SMS_APP_ID && env.TENCENT_SMS_SIGN && env.TENCENT_SMS_TEMPLATE_ID);
}

async function sha256HexBytes(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256(key: Uint8Array | string, text: string): Promise<Uint8Array> {
  const raw = typeof key === 'string' ? new TextEncoder().encode(key) : key;
  const imported = await crypto.subtle.importKey('raw', raw as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', imported, new TextEncoder().encode(text)));
}

/**
 * 腾讯云短信 SendSms（TC3-HMAC-SHA256 签名），单独导出方便测试核对签名串。
 * timestampSeconds 是 Unix 秒；签名日期按 UTC 取。
 */
export async function tencentSmsRequest(
  env: SmsEnv,
  phone: string,
  code: string,
  timestampSeconds: number,
): Promise<{ url: string; headers: Record<string, string>; body: string }> {
  if (!tencentConfigured(env)) throw new Error('sms');
  const host = 'sms.tencentcloudapi.com';
  const service = 'sms';
  const body = JSON.stringify({
    PhoneNumberSet: [`+86${phone}`],
    SmsSdkAppId: env.TENCENT_SMS_APP_ID,
    SignName: env.TENCENT_SMS_SIGN,
    TemplateId: env.TENCENT_SMS_TEMPLATE_ID,
    TemplateParamSet: [code],
  });
  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\n`;
  const signedHeaders = 'content-type;host';
  const canonicalRequest = ['POST', '/', '', canonicalHeaders, signedHeaders, await sha256HexBytes(body)].join('\n');
  const date = new Date(timestampSeconds * 1000).toISOString().slice(0, 10);
  const scope = `${date}/${service}/tc3_request`;
  const toSign = ['TC3-HMAC-SHA256', String(timestampSeconds), scope, await sha256HexBytes(canonicalRequest)].join('\n');
  const secretDate = await hmacSha256(`TC3${env.TENCENT_SMS_SECRET_KEY}`, date);
  const secretService = await hmacSha256(secretDate, service);
  const secretSigning = await hmacSha256(secretService, 'tc3_request');
  const signature = [...await hmacSha256(secretSigning, toSign)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return {
    url: `https://${host}/`,
    headers: {
      Authorization: `TC3-HMAC-SHA256 Credential=${env.TENCENT_SMS_SECRET_ID}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
      'Content-Type': 'application/json; charset=utf-8',
      'X-TC-Action': 'SendSms',
      'X-TC-Timestamp': String(timestampSeconds),
      'X-TC-Version': '2021-01-11',
      'X-TC-Region': env.TENCENT_SMS_REGION || 'ap-guangzhou',
    },
    body,
  };
}

export function tencentSmsSender(env: SmsEnv, fetcher: typeof fetch = fetch): SmsSender | undefined {
  if (!tencentConfigured(env)) return undefined;
  return async (phone, code) => {
    const signed = await tencentSmsRequest(env, phone, code, Math.floor(Date.now() / 1000));
    const response = await fetcher(signed.url, { method: 'POST', headers: signed.headers, body: signed.body });
    if (!response.ok) {
      console.error(JSON.stringify({ message: 'sms failed', provider: 'tencent', status: response.status }));
      return false;
    }
    const payload = await response.json() as {
      Response?: { SendStatusSet?: { Code?: string }[]; Error?: { Code?: string } };
    };
    const ok = !payload.Response?.Error && payload.Response?.SendStatusSet?.[0]?.Code === 'Ok';
    if (!ok) console.error(JSON.stringify({ message: 'sms failed', provider: 'tencent', code: payload.Response?.Error?.Code ?? payload.Response?.SendStatusSet?.[0]?.Code ?? 'unknown' }));
    return ok;
  };
}

/**
 * 按 SMS_PROVIDER 选短信通道。写了不认识的 provider 就当未配置，
 * 不悄悄换另一家发，免得账单和签名对不上还查不出来。
 */
export function smsSender(env: SmsEnv, fetcher: typeof fetch = fetch): SmsSender | undefined {
  const provider = env.SMS_PROVIDER?.trim().toLowerCase();
  if (provider === 'aliyun') return aliyunSmsSender(env, fetcher);
  if (provider === 'tencent') return tencentSmsSender(env, fetcher);
  if (provider) return undefined;
  return aliyunSmsSender(env, fetcher) ?? tencentSmsSender(env, fetcher);
}

export function visionReader(env: VisionEnv, fetcher: typeof fetch = fetch): ((input: VisionRequest) => Promise<VisionResult>) | undefined {
  if (!env.VISION_API_URL || !env.VISION_API_KEY) return undefined;
  return async (input) => {
    if (!input.image.startsWith('data:image/')) return { ready: false, message: '照片格式不对，没有生成报告。' };
    const response = await fetcher(env.VISION_API_URL!, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.VISION_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.VISION_MODEL || 'gpt-4o-mini',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: input.mode === 'palm'
              ? `这是一张${input.hand || '未分'}手的手相照片。只用传统手相说法写一段文化参考，不要做医学诊断，不要判断疾病。若看不清，就说看不清。`
              : '这是一张面相照片。只用传统面相说法写一段文化参考，不要做医学诊断，不要判断疾病。若看不清，就说看不清。' },
            { type: 'image_url', image_url: { url: input.image } },
          ],
        }],
      }),
    });
    if (!response.ok) {
      console.error(JSON.stringify({ message: 'vision failed', status: response.status }));
      return { ready: false, message: '解读没有完成，没有编造内容。' };
    }
    const payload = await response.json() as { choices?: { message?: { content?: string } }[] };
    const text = payload.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) return { ready: false, message: '解读没有返回文字，没有编造内容。' };
    return { ready: true, text };
  };
}

export { VISION_OFF };
