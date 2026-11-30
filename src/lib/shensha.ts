import type { Pillar } from './bazi.ts';

export type ShenShaHit = { name: string; where: string };

const TIAN_YI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
  辛: ['午', '寅'],
};
const WEN_CHANG: Record<string, string> = {
  甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉', 庚: '亥', 辛: '子', 壬: '寅', 癸: '卯',
};
const LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};
const YANG_REN: Record<string, string> = {
  甲: '卯', 乙: '寅', 丙: '午', 丁: '巳', 戊: '午', 己: '巳', 庚: '酉', 辛: '申', 壬: '子', 癸: '亥',
};
const TIAN_DE: Record<string, string> = {
  寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲', 申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚',
};
const YUE_DE: Record<string, string> = {
  寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬', 亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚',
};

function triad(zhi: string): '申子辰' | '寅午戌' | '巳酉丑' | '亥卯未' {
  if ('申子辰'.includes(zhi)) return '申子辰';
  if ('寅午戌'.includes(zhi)) return '寅午戌';
  if ('巳酉丑'.includes(zhi)) return '巳酉丑';
  return '亥卯未';
}

const BY_TRIAD = {
  驿马: { 申子辰: '寅', 寅午戌: '申', 巳酉丑: '亥', 亥卯未: '巳' },
  桃花: { 申子辰: '酉', 寅午戌: '卯', 巳酉丑: '午', 亥卯未: '子' },
  华盖: { 申子辰: '辰', 寅午戌: '戌', 巳酉丑: '丑', 亥卯未: '未' },
  将星: { 申子辰: '子', 寅午戌: '午', 巳酉丑: '酉', 亥卯未: '卯' },
  劫煞: { 申子辰: '巳', 寅午戌: '亥', 巳酉丑: '寅', 亥卯未: '申' },
  亡神: { 申子辰: '亥', 寅午戌: '巳', 巳酉丑: '申', 亥卯未: '寅' },
} as const;

function places(pillars: Pillar[], token: string): string[] {
  return pillars.filter((pillar) => pillar.gan === token || pillar.zhi === token).map((pillar) => pillar.label);
}

/** 常用神煞。天乙、文昌、禄、羊刃看日干；驿马桃花华盖将星劫煞亡神看年支与日支；天德月德看月支。 */
export function commonShenSha(pillars: Pillar[]): ShenShaHit[] {
  const day = pillars.find((pillar) => pillar.key === 'day');
  const month = pillars.find((pillar) => pillar.key === 'month');
  const year = pillars.find((pillar) => pillar.key === 'year');
  if (!day || !month || !year) return [];
  const hits: ShenShaHit[] = [];
  const add = (name: string, token: string | undefined) => {
    if (!token) return;
    const where = places(pillars, token);
    if (where.length) hits.push({ name, where: where.join('、') });
  };
  for (const token of TIAN_YI[day.gan] ?? []) add('天乙贵人', token);
  add('文昌', WEN_CHANG[day.gan]);
  add('禄神', LU[day.gan]);
  add('羊刃', YANG_REN[day.gan]);
  add('天德', TIAN_DE[month.zhi]);
  add('月德', YUE_DE[month.zhi]);
  for (const [name, table] of Object.entries(BY_TRIAD)) {
    add(`${name}（年）`, table[triad(year.zhi)]);
    if (triad(day.zhi) !== triad(year.zhi)) add(`${name}（日）`, table[triad(day.zhi)]);
  }
  return hits;
}
