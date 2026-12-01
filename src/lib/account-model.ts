/** 象筹与献案的纯规则。服务端落账以这些常量与判断为准，页面只负责展示。 */

export const INVITE_INVITEE = 30;
export const INVITE_INVITER = 15;
export const INVITE_USES = 5;
export const MAX_INVITES_PER_USER = 3;
/** 好友实付金额的一成，换成象筹。券和象筹抵扣的部分不算。 */
export const INVITE_SPEND_SHARE = 0.1;
export const SIGNUP_GIFT = 20;
export const CHECKIN_CREDITS = 10;
/** 100 象筹 = 1 元。象筹只能抵扣，不能提现或转让。 */
export const CREDITS_PER_YUAN = 100;
export const MAX_CREDIT_RATIO = 0.6;
export const ORDER_TTL_MS = 30 * 60 * 1000;
export const WELCOME_COUPON_NAME = '新户券';
export const WELCOME_COUPON_OFF = 200;
export const OFFERING_SPENDS = [8, 18, 36, 88] as const;
export type OfferingSpend = (typeof OFFERING_SPENDS)[number];

export const PRODUCTS = [
  { id: 'dream-extra', name: '解梦续看', amountCents: 600, grant: 'dream' },
  { id: 'lot-extra', name: '灵签再求', amountCents: 600, grant: 'lot' },
  { id: 'tarot-key', name: '牌钥', amountCents: 1200, grant: 'tarot' },
  { id: 'liuyao-note', name: '六爻专问', amountCents: 1800, grant: '' },
  { id: 'lamp-night', name: '祈福灯·一夜', amountCents: 600, grant: 'lamp' },
  { id: 'lamp-week', name: '祈福灯·七日', amountCents: 1800, grant: 'lamp' },
  { id: 'lamp-month', name: '祈福灯·一月', amountCents: 4800, grant: 'lamp' },
  { id: 'palm-report', name: '手相报告', amountCents: 2800, grant: '' },
  { id: 'face-report', name: '面相报告', amountCents: 2800, grant: '' },
  { id: 'honor-plaque', name: '案上题名', amountCents: 3600, grant: '' },
] as const;

export type ProductId = (typeof PRODUCTS)[number]['id'];

export function productById(id: string) {
  return PRODUCTS.find((item) => item.id === id) ?? null;
}

export type Quote = {
  cashCents: number;
  creditUsed: number;
  couponOffCents: number;
};

/** 券和象筹二选一。象筹最多抵订单的六成，且按整元抵。 */
export function quoteOrder(input: { amountCents: number; credits: number; useCredits: boolean; couponOffCents: number }): Quote {
  const amount = Math.max(0, Math.floor(input.amountCents));
  if (input.couponOffCents > 0) {
    const off = Math.min(amount, Math.floor(input.couponOffCents));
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

/** 称号只看这个人在献案上花掉的象筹，不看充值额，也不看点赞。 */
export function titleForSpend(spend: number): string {
  if (spend >= 200) return '夜案';
  if (spend >= 88) return '持筹';
  if (spend >= 36) return '案前';
  if (spend >= 8) return '留字';
  return '过客';
}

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
