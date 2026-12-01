/** 象筹与献案的纯规则。服务端落账以这些常量与判断为准，页面只负责展示。 */

export const INVITE_INVITEE = 30;
export const INVITE_INVITER = 15;
export const INVITE_USES = 5;
export const MAX_INVITES_PER_USER = 3;
export const OFFERING_SPENDS = [8, 18, 36, 88] as const;
export type OfferingSpend = (typeof OFFERING_SPENDS)[number];

export const SKUS = [
  { id: 'chou-small', name: '一小筹', amountCents: 600, points: 60, note: '够写几次短献词' },
  { id: 'chou-letter', name: '一函', amountCents: 3000, points: 320, note: '留给一段时间里的献案' },
  { id: 'chou-desk', name: '一案', amountCents: 6800, points: 780, note: '长期留在案上的额度' },
] as const;

export type SkuId = (typeof SKUS)[number]['id'];

export function skuById(id: string) {
  return SKUS.find((sku) => sku.id === id) ?? null;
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
