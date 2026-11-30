import { Solar } from 'lunar-javascript';
import type { Gender } from './birth.ts';

export type Trigram = '坎' | '坤' | '震' | '巽' | '乾' | '兑' | '艮' | '离';
export type StarName = '生气' | '天医' | '延年' | '伏位' | '绝命' | '五鬼' | '六煞' | '祸害';

export type Mountain = {
  name: string;
  trigram: Trigram;
  bearing: number;
};

export type DirectionStar = {
  trigram: Trigram;
  direction: string;
  star: StarName;
  alias: string;
  element: string;
  luck: '吉' | '凶';
  level: string;
};

export type MingGua = {
  year: number;
  number: number;
  trigram: Trigram;
  group: '东四' | '西四';
  hosted: boolean;
};

export type HouseChart = {
  mountain: Mountain;
  facing: Mountain;
  trigram: Trigram;
  group: '东四' | '西四';
  directions: DirectionStar[];
};

const BITS: Record<Trigram, number> = {
  坤: 0b000,
  震: 0b001,
  坎: 0b010,
  兑: 0b011,
  艮: 0b100,
  离: 0b101,
  巽: 0b110,
  乾: 0b111,
};

const STAR_BY_MASK: Record<number, StarName> = {
  0b000: '伏位',
  0b100: '生气',
  0b001: '祸害',
  0b010: '绝命',
  0b011: '天医',
  0b110: '五鬼',
  0b101: '六煞',
  0b111: '延年',
};

const STAR_META: Record<StarName, { alias: string; element: string; luck: '吉' | '凶'; level: string }> = {
  生气: { alias: '贪狼', element: '木', luck: '吉', level: '大吉' },
  延年: { alias: '武曲', element: '金', luck: '吉', level: '中吉' },
  天医: { alias: '巨门', element: '土', luck: '吉', level: '次吉' },
  伏位: { alias: '辅弼', element: '木', luck: '吉', level: '小吉' },
  祸害: { alias: '禄存', element: '土', luck: '凶', level: '小凶' },
  六煞: { alias: '文曲', element: '水', luck: '凶', level: '次凶' },
  五鬼: { alias: '廉贞', element: '火', luck: '凶', level: '大凶' },
  绝命: { alias: '破军', element: '金', luck: '凶', level: '大凶' },
};

export const DIRECTION_ORDER: { trigram: Trigram; direction: string; bearing: number }[] = [
  { trigram: '坎', direction: '北', bearing: 0 },
  { trigram: '艮', direction: '东北', bearing: 45 },
  { trigram: '震', direction: '东', bearing: 90 },
  { trigram: '巽', direction: '东南', bearing: 135 },
  { trigram: '离', direction: '南', bearing: 180 },
  { trigram: '坤', direction: '西南', bearing: 225 },
  { trigram: '兑', direction: '西', bearing: 270 },
  { trigram: '乾', direction: '西北', bearing: 315 },
];

/** Clockwise from 子 at true north, 15° each. */
export const MOUNTAINS: Mountain[] = [
  { name: '子', trigram: '坎', bearing: 0 },
  { name: '癸', trigram: '坎', bearing: 15 },
  { name: '丑', trigram: '艮', bearing: 30 },
  { name: '艮', trigram: '艮', bearing: 45 },
  { name: '寅', trigram: '艮', bearing: 60 },
  { name: '甲', trigram: '震', bearing: 75 },
  { name: '卯', trigram: '震', bearing: 90 },
  { name: '乙', trigram: '震', bearing: 105 },
  { name: '辰', trigram: '巽', bearing: 120 },
  { name: '巽', trigram: '巽', bearing: 135 },
  { name: '巳', trigram: '巽', bearing: 150 },
  { name: '丙', trigram: '离', bearing: 165 },
  { name: '午', trigram: '离', bearing: 180 },
  { name: '丁', trigram: '离', bearing: 195 },
  { name: '未', trigram: '坤', bearing: 210 },
  { name: '坤', trigram: '坤', bearing: 225 },
  { name: '申', trigram: '坤', bearing: 240 },
  { name: '庚', trigram: '兑', bearing: 255 },
  { name: '酉', trigram: '兑', bearing: 270 },
  { name: '辛', trigram: '兑', bearing: 285 },
  { name: '戌', trigram: '乾', bearing: 300 },
  { name: '乾', trigram: '乾', bearing: 315 },
  { name: '亥', trigram: '乾', bearing: 330 },
  { name: '壬', trigram: '坎', bearing: 345 },
];

const EAST = new Set<Trigram>(['坎', '离', '震', '巽']);
const GUA_BY_NUMBER: Record<number, Trigram> = {
  1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离',
};

export function mountainByName(name: string): Mountain {
  return MOUNTAINS.find((m) => m.name === name) ?? MOUNTAINS[0];
}

export function oppositeMountain(mountain: Mountain): Mountain {
  const index = MOUNTAINS.findIndex((m) => m.name === mountain.name);
  return MOUNTAINS[(index + 12) % 24] ?? MOUNTAINS[12];
}

function starBetween(house: Trigram, other: Trigram): StarName {
  const mask = BITS[house] ^ BITS[other];
  return STAR_BY_MASK[mask] ?? '伏位';
}

export function houseGroup(trigram: Trigram): '东四' | '西四' {
  return EAST.has(trigram) ? '东四' : '西四';
}

export function chartHouse(mountainName: string): HouseChart {
  const mountain = mountainByName(mountainName);
  const facing = oppositeMountain(mountain);
  const directions = DIRECTION_ORDER.map((dir) => {
    const star = starBetween(mountain.trigram, dir.trigram);
    const meta = STAR_META[star];
    return { trigram: dir.trigram, direction: dir.direction, star, ...meta };
  });
  return {
    mountain,
    facing,
    trigram: mountain.trigram,
    group: houseGroup(mountain.trigram),
    directions,
  };
}

function mod9(n: number): number {
  let r = n % 9;
  if (r <= 0) r += 9;
  return r;
}

/** 命卦按农历年。男 (1991−年) 取九余，女 (年−1985) 取九余；五数男寄坤、女寄艮。 */
export function mingGua(lunarYear: number, gender: Gender): MingGua {
  const raw = gender === 'male' ? mod9(1991 - lunarYear) : mod9(lunarYear - 1985);
  const hosted = raw === 5;
  const trigram: Trigram = hosted ? (gender === 'male' ? '坤' : '艮') : (GUA_BY_NUMBER[raw] ?? '坎');
  return { year: lunarYear, number: raw, trigram, group: houseGroup(trigram), hosted };
}

export function lunarYearOf(year: number, month: number, day: number): number {
  return Solar.fromYmdHms(year, month, day, 12, 0, 0).getLunar().getYear();
}

const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];
export const FLY_STAR_NAME = ['', '一白', '二黑', '三碧', '四绿', '五黄', '六白', '七赤', '八白', '九紫'];

export type FlyingStars = {
  year: number;
  center: number;
  centerName: string;
  byPalace: Record<number, { star: number; name: string }>;
};

export function yearFlyingStars(year: number): FlyingStars {
  let sum = String(year).split('').reduce((acc, ch) => acc + Number(ch), 0);
  while (sum > 9) sum = String(sum).split('').reduce((acc, ch) => acc + Number(ch), 0);
  let center = 11 - sum;
  while (center > 9) center -= 9;
  if (center <= 0) center += 9;
  const byPalace: FlyingStars['byPalace'] = {};
  FLY_PATH.forEach((palace, index) => {
    const star = ((center - 1 + index) % 9) + 1;
    byPalace[palace] = { star, name: FLY_STAR_NAME[star] ?? '' };
  });
  return { year, center, centerName: FLY_STAR_NAME[center] ?? '', byPalace };
}

export const PALACE_GRID = [4, 9, 2, 3, 5, 7, 8, 1, 6];

export function directionTrigram(palace: number): Trigram | null {
  const map: Record<number, Trigram> = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离' };
  return map[palace] ?? null;
}
