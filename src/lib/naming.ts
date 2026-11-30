import { pinyin } from 'pinyin-pro';
import type { ElementScores } from './bazi.ts';
import { chartBazi } from './bazi.ts';
import type { BirthInput } from './birth.ts';
import { charsFor } from './name-chars.ts';
import { kangxiStrokes, strokeElement } from './strokes.ts';

export type LuckLevel = '大吉' | '吉' | '半吉' | '凶';
export type Element = keyof ElementScores;

export type GeNumber = {
  name: string;
  value: number;
  reduced: number;
  element: Element;
  level: LuckLevel;
  gloss: string;
};

export type NameScore = {
  surname: string;
  given: string;
  full: string;
  strokes: number[];
  missing: number[];
  ge: GeNumber[];
  sancai: string;
  sancaiScore: number;
  wuxingText: string;
  tones: string;
  rhythm: string;
  parts: { wuge: number; sancai: number; wuxing: number; rhythm: number };
  total: number;
  label: string;
};

const GLOSS = [
  '',
  '太极', '分离', '才艺', '破败', '福禄', '安稳', '独立', '发达', '破舟', '终局',
  '逢雨', '薄弱', '春日', '破兆', '福寿', '厚重', '刚强', '有志', '多难', '空虚',
  '明月', '秋草', '壮丽', '金钱', '英敏', '变怪', '中折', '浮萍', '智谋', '成败',
  '春日', '宝马', '升天', '破家', '高楼', '波澜', '权威', '艺才', '富贵', '退安',
  '德望', '美术', '散财', '烦闷', '顺风', '浪舟', '开花', '青松', '交加', '小舟',
  '沉浮', '达眼', '忧愁', '多难', '善恶', '浪子', '寒莺', '晚成', '失意', '无谋',
  '名利', '衰败', '舟归', '非命', '归海', '进退', '通达', '发明', '停滞', '残花',
  '劳碌', '辛苦', '无勇', '残菊', '退守', '离散', '半吉', '晚凶', '不定', '遁世', '还原',
];

const GREAT = new Set([1, 3, 5, 6, 7, 8, 11, 13, 15, 16, 21, 23, 24, 25, 31, 32, 33, 35, 37, 39, 41, 45, 47, 48, 52, 61, 63, 65, 67, 68, 81]);
const GOOD = new Set([17, 18, 29]);
const HALF = new Set([27, 30, 38, 42, 51, 55, 58, 71, 73, 75, 77]);

export function reduce81(n: number): number {
  let v = n;
  while (v > 81) v -= 80;
  return v;
}

export function luckOf(n: number): { level: LuckLevel; gloss: string } {
  const v = reduce81(n);
  const gloss = GLOSS[v] ?? '';
  if (GREAT.has(v)) return { level: '大吉', gloss };
  if (GOOD.has(v)) return { level: '吉', gloss };
  if (HALF.has(v)) return { level: '半吉', gloss };
  return { level: '凶', gloss };
}

const SHENG: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type WuGe = {
  tian: number;
  ren: number;
  di: number;
  wai: number;
  zong: number;
  compound: boolean;
  singleGiven: boolean;
};

/** 外格 = 天格 + 地格 − 人格，单姓单名与复姓都成立。 */
export function wuGe(strokes: number[], surnameLength: number): WuGe {
  const sur = strokes.slice(0, surnameLength);
  const giv = strokes.slice(surnameLength);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const compound = surnameLength >= 2;
  const singleGiven = giv.length <= 1;
  const tian = compound ? sum(sur) : (sur[0] ?? 0) + 1;
  const ren = (sur[sur.length - 1] ?? 0) + (giv[0] ?? 0);
  const di = singleGiven ? (giv[0] ?? 0) + 1 : sum(giv);
  const zong = sum(strokes);
  const wai = tian + di - ren;
  return { tian, ren, di, wai, zong, compound, singleGiven };
}

function ge(name: string, value: number): GeNumber {
  const reduced = reduce81(value);
  const luck = luckOf(value);
  return { name, value, reduced, element: strokeElement(reduced), level: luck.level, gloss: luck.gloss };
}

function sancaiRelation(a: Element, b: Element): number {
  if (a === b) return 6;
  if (SHENG[a] === b) return 10;
  if (SHENG[b] === a) return 4;
  if (KE[a] === b) return -6;
  return -2;
}

function sancaiLabel(score: number): string {
  if (score >= 16) return '相生';
  if (score >= 8) return '相助';
  return score >= 0 ? '平' : '相克';
}

const LEVEL_POINT: Record<LuckLevel, number> = { 大吉: 16, 吉: 12, 半吉: 7, 凶: 2 };

function toneOf(reading: string): string {
  const n = Number(reading.slice(-1));
  if (n === 1 || n === 2) return '平';
  if (n === 3 || n === 4) return '仄';
  return '轻';
}

function readings(text: string): string[] {
  const list = pinyin(text, { toneType: 'num', type: 'array', nonZh: 'removed' });
  return Array.isArray(list) ? list.map(String) : [String(list)];
}

export function scoreName(
  surname: string,
  given: string,
  favored: Element[] = [],
  avoid: Element[] = [],
  strokeOverride?: Array<number | null>,
): NameScore {
  const full = `${surname}${given}`;
  const chars = [...full];
  const strokes = chars.map((ch, i) => {
    const override = strokeOverride?.[i];
    if (typeof override === 'number' && override > 0) return override;
    return kangxiStrokes(ch) ?? 0;
  });
  const missing = strokes.flatMap((count, index) => (count === 0 ? [index] : []));
  const geNumbers = wuGe(strokes, [...surname].length);
  const ges = [
    ge('天格', geNumbers.tian),
    ge('人格', geNumbers.ren),
    ge('地格', geNumbers.di),
    ge('外格', geNumbers.wai),
    ge('总格', geNumbers.zong),
  ];
  const sancaiRaw =
    sancaiRelation(ges[0].element, ges[1].element) + sancaiRelation(ges[1].element, ges[2].element);
  const weights = [0.6, 1.4, 1.1, 0.8, 1.2];
  const weighted = ges.reduce((sum, item, i) => sum + LEVEL_POINT[item.level] * (weights[i] ?? 1), 0);
  const wugePart = Math.round((weighted / 81.6) * 45);
  const sancaiPart = Math.round(((sancaiRaw + 12) / 32) * 20);
  const givenEls = strokes.slice([...surname].length).map((count) => strokeElement(count || 1));
  let wuxingPart = 10;
  if (favored.length || avoid.length) {
    const each = givenEls.map((el) => {
      if (favored[0] === el) return 10;
      if (favored.includes(el)) return 7;
      if (avoid.includes(el)) return 1;
      return 4;
    });
    wuxingPart = Math.round((each.reduce((a, b) => a + b, 0) / (each.length * 10 || 1)) * 20);
  }
  const py = readings(full);
  const tones = py.map(toneOf);
  let rhythmRaw = 8;
  for (let i = 1; i < tones.length; i++) {
    if (tones[i] !== tones[i - 1] && tones[i] !== '轻' && tones[i - 1] !== '轻') rhythmRaw += 2;
  }
  if (tones.length >= 2 && tones.every((t) => t === tones[0])) rhythmRaw -= 6;
  const syllables = py.map((p) => p.replace(/\d/g, ''));
  for (let i = 1; i < syllables.length; i++) {
    if (syllables[i] && syllables[i] === syllables[i - 1]) rhythmRaw -= 4;
  }
  const rhythmPart = Math.max(0, Math.min(15, rhythmRaw));
  const total = Math.max(0, Math.min(100, wugePart + sancaiPart + wuxingPart + rhythmPart));
  return {
    surname,
    given,
    full,
    strokes,
    missing,
    ge: ges,
    sancai: `${ges[0].element}${ges[1].element}${ges[2].element} ${sancaiLabel(sancaiRaw)}`,
    sancaiScore: sancaiRaw,
    wuxingText: givenEls.join(''),
    tones: py.join(' '),
    rhythm: tones.join(''),
    parts: { wuge: wugePart, sancai: sancaiPart, wuxing: wuxingPart, rhythm: rhythmPart },
    total,
    label: total >= 80 ? '结构顺' : total >= 65 ? '可用' : total >= 50 ? '平常' : '结构偏弱',
  };
}

export type NameAdvice = {
  favored: Element[];
  avoid: Element[];
  dayMaster: string;
  label: string;
  note: string;
};

export function nameAdvice(input: BirthInput): NameAdvice {
  const chart = chartBazi(input);
  return {
    favored: chart.strength.favored,
    avoid: chart.strength.avoid,
    dayMaster: `${chart.strength.dayMaster}${chart.strength.dayElement}`,
    label: chart.strength.label,
    note: chart.strength.note,
  };
}

export function generateNames(
  surname: string,
  gender: 'male' | 'female',
  givenLength: 1 | 2,
  favored: Element[],
  avoid: Element[],
  limit = 24,
): NameScore[] {
  const pool = charsFor(gender).map((item) => item.ch).filter((ch) => ![...surname].includes(ch));
  const preferred = favored.length
    ? pool.filter((ch) => {
        const n = kangxiStrokes(ch);
        return n != null && favored.includes(strokeElement(n));
      })
    : pool;
  const source = preferred.length >= 8 ? preferred : pool;
  const candidates: NameScore[] = [];
  if (givenLength === 1) {
    for (const ch of source) candidates.push(scoreName(surname, ch, favored, avoid));
  } else {
    for (const a of source) {
      for (const b of source) {
        if (a === b) continue;
        candidates.push(scoreName(surname, a + b, favored, avoid));
      }
    }
  }
  const strict = candidates.filter((item) => item.ge[1]?.level !== '凶' && item.missing.length === 0);
  const list = (strict.length >= 8 ? strict : candidates.filter((item) => item.missing.length === 0)).sort(
    (a, b) => b.total - a.total,
  );
  const picked: NameScore[] = [];
  const usedFirst = new Map<string, number>();
  for (const item of list) {
    const first = [...item.given][0] ?? '';
    const count = usedFirst.get(first) ?? 0;
    if (count >= 3) continue;
    usedFirst.set(first, count + 1);
    picked.push(item);
    if (picked.length >= limit) break;
  }
  return picked;
}
