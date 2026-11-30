import { astro } from 'iztro';
import type { BirthInput } from './birth.ts';
import { resolveMoment } from './birth.ts';

export type StarView = {
  name: string;
  brightness: string;
  mutagen: string;
};

export type PalaceView = {
  name: string;
  stem: string;
  branch: string;
  isBody: boolean;
  major: StarView[];
  minor: StarView[];
  adjective: StarView[];
  changsheng: string;
  decadal: [number, number];
  decadalStem: string;
  decadalBranch: string;
};

export type FlowView = {
  year: number;
  index: number;
  stem: string;
  branch: string;
  mutagen: string[];
  decadalIndex: number;
  decadalStem: string;
  decadalBranch: string;
  decadalMutagen: string[];
  nominalAge: number | null;
};

export type ZiweiChart = {
  fiveElements: string;
  soul: string;
  body: string;
  soulBranch: string;
  bodyBranch: string;
  soulPalace: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  time: string;
  timeRange: string;
  zodiac: string;
  sign: string;
  palaces: PalaceView[];
  flow: FlowView;
  dayDivide: 'current' | 'forward';
};

type RawStar = { name: string; brightness?: string; mutagen?: string };
type RawPalace = {
  name: string;
  isBodyPalace?: boolean;
  heavenlyStem: string;
  earthlyBranch: string;
  majorStars: RawStar[];
  minorStars: RawStar[];
  adjectiveStars?: RawStar[];
  changsheng12?: string;
  decadal?: { range: number[]; heavenlyStem: string; earthlyBranch: string };
};
type RawHoroscope = {
  yearly: { index: number; heavenlyStem: string; earthlyBranch: string; mutagen: string[] };
  decadal: { index: number; heavenlyStem: string; earthlyBranch: string; mutagen: string[] };
  age?: { nominalAge?: number };
};
type RawChart = {
  fiveElementsClass: string;
  soul: string;
  body: string;
  earthlyBranchOfSoulPalace: string;
  earthlyBranchOfBodyPalace: string;
  solarDate: string;
  lunarDate: string;
  chineseDate: string;
  time: string;
  timeRange: string;
  zodiac: string;
  sign: string;
  palaces: RawPalace[];
  horoscope: (date: string) => RawHoroscope;
};

export function hourToTimeIndex(hour: number): number {
  if (hour >= 23) return 12;
  if (hour <= 0) return 0;
  return Math.floor((hour + 1) / 2);
}

function stars(list: RawStar[] | undefined): StarView[] {
  return (list ?? []).map((s) => ({
    name: s.name,
    brightness: s.brightness ?? '',
    mutagen: s.mutagen ?? '',
  }));
}

export function chartZiwei(input: BirthInput, flowYear: number, fixLeap = true): ZiweiChart {
  const moment = resolveMoment(input);
  const dayDivide = input.ziHour === 'same-day' ? 'current' : 'forward';
  const gender = input.gender === 'male' ? '男' : '女';
  const useLunar = input.calendar === 'lunar' && !input.useTrueSolar;
  const dateStr = useLunar
    ? `${input.year}-${input.month}-${input.day}`
    : `${moment.used.year}-${moment.used.month}-${moment.used.day}`;
  const timeIndex = hourToTimeIndex(useLunar ? input.hour : moment.used.hour);
  const chart = astro.withOptions({
    type: useLunar ? 'lunar' : 'solar',
    dateStr,
    timeIndex,
    gender,
    isLeapMonth: useLunar ? input.isLeapMonth : false,
    fixLeap,
    language: 'zh-CN',
    config: {
      dayDivide,
      yearDivide: 'normal',
      horoscopeDivide: 'normal',
      algorithm: 'default',
    },
  }) as unknown as RawChart;

  const palaces: PalaceView[] = chart.palaces.map((p) => ({
    name: p.name,
    stem: p.heavenlyStem,
    branch: p.earthlyBranch,
    isBody: Boolean(p.isBodyPalace),
    major: stars(p.majorStars),
    minor: stars(p.minorStars),
    adjective: stars(p.adjectiveStars),
    changsheng: p.changsheng12 ?? '',
    decadal: [p.decadal?.range?.[0] ?? 0, p.decadal?.range?.[1] ?? 0],
    decadalStem: p.decadal?.heavenlyStem ?? '',
    decadalBranch: p.decadal?.earthlyBranch ?? '',
  }));
  const soul = palaces.find((p) => p.name === '命宫');
  const horo = chart.horoscope(`${flowYear}-7-1`);
  return {
    fiveElements: chart.fiveElementsClass,
    soul: chart.soul,
    body: chart.body,
    soulBranch: chart.earthlyBranchOfSoulPalace,
    bodyBranch: chart.earthlyBranchOfBodyPalace,
    soulPalace: soul ? `${soul.stem}${soul.branch}` : '',
    solarDate: chart.solarDate,
    lunarDate: chart.lunarDate,
    chineseDate: chart.chineseDate,
    time: chart.time,
    timeRange: chart.timeRange,
    zodiac: chart.zodiac,
    sign: chart.sign,
    palaces,
    dayDivide,
    flow: {
      year: flowYear,
      index: horo.yearly.index,
      stem: horo.yearly.heavenlyStem,
      branch: horo.yearly.earthlyBranch,
      mutagen: horo.yearly.mutagen ?? [],
      decadalIndex: horo.decadal.index,
      decadalStem: horo.decadal.heavenlyStem,
      decadalBranch: horo.decadal.earthlyBranch,
      decadalMutagen: horo.decadal.mutagen ?? [],
      nominalAge: horo.age?.nominalAge ?? null,
    },
  };
}

export const BRANCH_RING = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

/** 本宫、三合两宫、对宫。 */
export function sanFangSiZheng(branch: string): string[] {
  const index = BRANCH_RING.indexOf(branch);
  if (index < 0) return [];
  return [0, 4, 6, 8].map((step) => BRANCH_RING[(index + step) % 12] ?? branch);
}

export function listSihua(palaces: PalaceView[]): { mutagen: string; star: string; palace: string; brightness: string }[] {
  const found: { mutagen: string; star: string; palace: string; brightness: string }[] = [];
  for (const palace of palaces) {
    for (const star of [...palace.major, ...palace.minor, ...palace.adjective]) {
      if (star.mutagen) found.push({ mutagen: star.mutagen, star: star.name, palace: palace.name, brightness: star.brightness });
    }
  }
  return found;
}

const FLOW_LABEL = ['禄', '权', '科', '忌'];

export function locateNamedStars(palaces: PalaceView[], names: string[]): { mutagen: string; star: string; palace: string }[] {
  return names.map((name, index) => {
    const palace = palaces.find((item) => [...item.major, ...item.minor, ...item.adjective].some((star) => star.name === name));
    return { mutagen: FLOW_LABEL[index] ?? '', star: name, palace: palace?.name ?? '—' };
  });
}

export const BRANCH_GRID: Record<string, { row: number; col: number }> = {
  巳: { row: 1, col: 1 },
  午: { row: 1, col: 2 },
  未: { row: 1, col: 3 },
  申: { row: 1, col: 4 },
  辰: { row: 2, col: 1 },
  酉: { row: 2, col: 4 },
  卯: { row: 3, col: 1 },
  戌: { row: 3, col: 4 },
  寅: { row: 4, col: 1 },
  丑: { row: 4, col: 2 },
  子: { row: 4, col: 3 },
  亥: { row: 4, col: 4 },
};

const MUTAGEN_LABEL = ['禄', '权', '科', '忌'];

export function formatMutagen(stars: string[]): string {
  return stars.map((name, i) => `${name}化${MUTAGEN_LABEL[i] ?? ''}`).join(' ');
}
