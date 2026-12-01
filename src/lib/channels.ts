export type MailEnv = { RESEND_API_KEY?: string; EMAIL_FROM?: string };
export type SmsEnv = {
  ALIYUN_SMS_ACCESS_KEY_ID?: string;
  ALIYUN_SMS_ACCESS_KEY_SECRET?: string;
  ALIYUN_SMS_SIGN_NAME?: string;
  ALIYUN_SMS_TEMPLATE_CODE?: string;
};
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

export function aliyunSmsSender(env: SmsEnv, fetcher: typeof fetch = fetch): ((phone: string, code: string) => Promise<boolean>) | undefined {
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
