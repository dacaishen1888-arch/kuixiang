/** 象筹与献案的纯规则。服务端落账以这些常量与判断为准，页面只负责展示。 */

export const INVITE_INVITEE = 30;
export const INVITE_INVITER = 15;
export const INVITE_USES = 5;
export const MAX_INVITES_PER_USER = 3;
/** 好友实付金额的一成，换成象筹。券和象筹抵扣的部分不算。 */
export const INVITE_SPEND_SHARE = 0.1;
export const SIGNUP_GIFT = 1000;
export const CHECKIN_CREDITS = 100;
/** 100 象筹 = 1 元。象筹只能抵扣，不能提现或转让。 */
export const CREDITS_PER_YUAN = 100;
export const MAX_CREDIT_RATIO = 0.6;
export const ORDER_TTL_MS = 30 * 60 * 1000;
export const WELCOME_COUPON_NAME = '新户八折';
/** 负数表示折扣百分比，-20 即八折。 */
export const WELCOME_COUPON_OFF = -20;
export const WELCOME_COUPON_COUNT = 3;
export const WELCOME_COUPON_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const OFFERING_SPENDS = [8, 18, 36, 88] as const;
export type OfferingSpend = (typeof OFFERING_SPENDS)[number];

export const PRODUCTS = [
  { id: 'dream-extra', name: '解梦续看', amountCents: 600, grant: 'dream', credits: 0 },
  { id: 'lot-extra', name: '灵签再求', amountCents: 600, grant: 'lot', credits: 0 },
  { id: 'tarot-key', name: '牌钥', amountCents: 1200, grant: 'tarot', credits: 0 },
  { id: 'liuyao-note', name: '六爻专问', amountCents: 1800, grant: '', credits: 0 },
  { id: 'lamp-month', name: '祈福灯·一月', amountCents: 4800, grant: 'lamp', credits: 0 },
  { id: 'lamp-hundred', name: '祈福灯·百日', amountCents: 12800, grant: 'lamp', credits: 0 },
  { id: 'lamp-year', name: '祈福灯·一年', amountCents: 29800, grant: 'lamp', credits: 0 },
  { id: 'lamp-life', name: '祈福灯·终身', amountCents: 69800, grant: 'lamp', credits: 0 },
  { id: 'palm-report', name: '手相报告', amountCents: 2800, grant: '', credits: 0 },
  { id: 'face-report', name: '面相报告', amountCents: 2800, grant: '', credits: 0 },
  { id: 'honor-plaque', name: '案上题名', amountCents: 3600, grant: '', credits: 0 },
] as const;

/** 充值档。一百象筹抵一元，档位本身不加赠，付清后才入账。 */
export const CREDIT_PACKS = [
  { id: 'pack-note', name: '一札', amountCents: 600, grant: '', credits: 600, note: '六百象筹，按标价一对一' },
  { id: 'pack-letter', name: '一函', amountCents: 3000, grant: '', credits: 3000, note: '三千象筹，没有加赠' },
  { id: 'pack-desk', name: '一案', amountCents: 6800, grant: '', credits: 6800, note: '六千八象筹，同样一对一' },
  { id: 'pack-case', name: '一匣', amountCents: 12800, grant: '', credits: 12800, note: '一万二千八百象筹，一对一' },
] as const;

export type ProductId = (typeof PRODUCTS)[number]['id'] | (typeof CREDIT_PACKS)[number]['id'];
export type Sellable = {
  id: string;
  name: string;
  amountCents: number;
  grant: string;
  credits: number;
  note?: string;
};

export function productById(id: string): Sellable | null {
  const product = PRODUCTS.find((item) => item.id === id);
  if (product) return product;
  return CREDIT_PACKS.find((item) => item.id === id) ?? null;
}

export function isLampProduct(id: string): boolean {
  return productById(id)?.grant === 'lamp';
}

export function isCreditPack(id: string): boolean {
  return CREDIT_PACKS.some((item) => item.id === id);
}

export type Quote = {
  cashCents: number;
  creditUsed: number;
  couponOffCents: number;
};

/** 券和象筹二选一。象筹最多抵订单的六成，且按整元抵。 */
export function quoteOrder(input: { amountCents: number; credits: number; useCredits: boolean; couponOffCents: number }): Quote {
  const amount = Math.max(0, Math.floor(input.amountCents));
  if (input.couponOffCents !== 0) {
    const off = input.couponOffCents < 0
      ? Math.min(amount, Math.floor(amount * Math.min(90, -input.couponOffCents) / 100))
      : Math.min(amount, Math.floor(input.couponOffCents));
    return { cashCents: amount - off, creditUsed: 0, couponOffCents: off };
  }
  if (!input.useCredits || input.credits < CREDITS_PER_YUAN) {
    return { cashCents: amount, creditUsed: 0, couponOffCents: 0 };
  }
  const cap = Math.floor(amount * MAX_CREDIT_RATIO);
  const affordable = Math.floor(input.credits / CREDITS_PER_YUAN) * CREDITS_PER_YUAN;
  const creditUsed = Math.min(cap, affordable);
  return { cashCents: amount - creditUsed, creditUsed, couponOffCents: 0 };
}

export function spendShareCredits(cashCents: number): number {
  if (cashCents <= 0) return 0;
  return Math.floor(cashCents * INVITE_SPEND_SHARE);
}

export function shanghaiDate(now: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}

export function formatChineseDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  return `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`;
}

export function formatChineseDateTime(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${Number(pick('year'))}年${Number(pick('month'))}月${Number(pick('day'))}日 ${pick('hour')}:${pick('minute')}`;
}

export function formatYuan(cents: number): string {
  const yuan = cents / 100;
  return `¥${Number.isInteger(yuan) ? String(yuan) : yuan.toFixed(2)}`;
}

/** 榜上不显示全名。单字补星，两字留首字，更长则留首尾。 */
export function maskName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length === 0) return '匿名';
  if (chars.length <= 2) return `${chars[0]}*`;
  return `${chars[0]}*${chars[chars.length - 1]}`;
}

/** 称号只看献案花掉的象筹。名称是本站自拟，不沿用别家榜号。 */
export function titleForSpend(spend: number): string {
  if (spend >= 200) return '太极玄尊';
  if (spend >= 88) return '司衡';
  if (spend >= 36) return '承灯';
  if (spend >= 8) return '初照';
  return '路人';
}

export const REDEEM_CODES: Record<string, number> = {
  KXLIGHT: 200,
  KXQUIET: 100,
};

export function isOfferingSpend(value: number): value is OfferingSpend {
  return (OFFERING_SPENDS as readonly number[]).includes(value);
}

/**
 * 支付入账的唯一闸门。
 * 没有配置密钥、没有验签结果、订单不是待支付，都不算付过。
 * 页面不能调用这个判断来“直接成功”。
 */
export function canSettlePayment(input: {
  secretConfigured: boolean;
  proof: { orderId: string; providerRef: string } | null;
  orderStatus: string;
}): boolean {
  if (!input.secretConfigured || !input.proof) return false;
  if (!input.proof.orderId || !input.proof.providerRef.trim()) return false;
  return input.orderStatus === 'pending';
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text || Array.from(text).length > max) return null;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 32) return null;
  }
  return text;
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/[\s-]/g, '');
  if (!/^1\d{10}$/.test(digits)) return null;
  return digits;
}

export function cleanPassword(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.length < 8 || value.length > 72) return null;
  return value;
}
