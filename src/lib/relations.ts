const SAN = [
  ['申', '子', '辰'],
  ['寅', '午', '戌'],
  ['亥', '卯', '未'],
  ['巳', '酉', '丑'],
] as const;
const CENTER = new Set(['子', '午', '卯', '酉']);

/** 半三合：同一三合里的两支，且必须带中神子午卯酉。巳丑、寅戌、亥未都不算。 */
export function isHalfSanhe(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  return SAN.some((set) => set.includes(a as never) && set.includes(b as never) && (CENTER.has(a) || CENTER.has(b)));
}

const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

export function isChong(a: string, b: string): boolean {
  return CHONG[a] === b;
}
