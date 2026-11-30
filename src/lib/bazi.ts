import type { BirthInput, Gender } from './birth.ts';
import { resolveMoment, solarOf } from './birth.ts';
import { commonShenSha, type ShenShaHit } from './shensha.ts';
import { formatYmdHm } from './solar-time.ts';

export type HiddenStem = { gan: string; shiShen: string };

export type Pillar = {
  key: 'year' | 'month' | 'day' | 'hour';
  label: string;
  gan: string;
  zhi: string;
  ganZhi: string;
  shiShen: string;
  hide: HiddenStem[];
  naYin: string;
  diShi: string;
  xunKong: string;
};

export type ElementScores = Record<'木' | '火' | '土' | '金' | '水', number>;

export type StrengthReading = {
  dayMaster: string;
  dayElement: Element;
  scores: ElementScores;
  ratio: number;
  deLing: boolean;
  deDi: boolean;
  strong: boolean;
  label: string;
  favored: Element[];
  avoid: Element[];
  note: string;
};

export type LiuNianRow = { year: number; age: number; ganZhi: string };

export type DaYunRow = {
  index: number;
  ganZhi: string;
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  liuNian: LiuNianRow[];
};

export type BaziChart = {
  pillars: Pillar[];
  gender: Gender;
  solarText: string;
  clockText: string;
  lunarText: string;
  zodiac: string;
  trueSolarText: string | null;
  deltaMinutes: number | null;
  ziHour: BirthInput['ziHour'];
  dayXunKong: string;
  shenSha: ShenShaHit[];
  strength: StrengthReading;
  yunForward: boolean;
  yunLabel: string;
  start: { years: number; months: number; days: number; hours: number; solarText: string };
  daYun: DaYunRow[];
};

type Element = keyof ElementScores;

const GAN_EL: Record<string, Element> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const SHENG: Record<Element, Element> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<Element, Element> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const STRONG_STAGE = new Set(['长生', '冠带', '临官', '帝旺']);
const HIDE_WEIGHT = [1, 0.6, 0.3];

function parentOf(el: Element): Element {
  return (Object.keys(SHENG) as Element[]).find((k) => SHENG[k] === el) ?? '水';
}

function controlledBy(el: Element): Element {
  return (Object.keys(KE) as Element[]).find((k) => KE[k] === el) ?? '木';
}

function zipHide(gans: string[], shi: string[]): HiddenStem[] {
  return gans.map((gan, i) => ({ gan, shiShen: shi[i] ?? '' }));
}

function scoreElements(pillars: Pillar[]): ElementScores {
  const scores: ElementScores = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const pillar of pillars) {
    scores[GAN_EL[pillar.gan]] += 1;
    const boost = pillar.key === 'month' ? 1.5 : 1;
    pillar.hide.forEach((h, i) => {
      scores[GAN_EL[h.gan]] += (HIDE_WEIGHT[i] ?? 0.3) * boost;
    });
  }
  for (const key of Object.keys(scores) as Element[]) {
    scores[key] = Math.round(scores[key] * 100) / 100;
  }
  return scores;
}

function readStrength(pillars: Pillar[]): StrengthReading {
  const day = pillars[2];
  const month = pillars[1];
  const dayElement = GAN_EL[day.gan];
  const scores = scoreElements(pillars);
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const ratio = scores[dayElement] / total;
  const monthMain = GAN_EL[month.hide[0]?.gan ?? '戊'];
  const deLing = monthMain === dayElement;
  const deDi = pillars.some((p) => STRONG_STAGE.has(p.diShi));
  const strong = (deLing && ratio >= 0.22) || ratio >= 0.32 || (deDi && ratio >= 0.26);
  const favored = (strong
    ? [controlledBy(dayElement), SHENG[dayElement], KE[dayElement]]
    : [parentOf(dayElement), dayElement]
  ).slice().sort((a, b) => scores[a] - scores[b]);
  const avoid = (['木', '火', '土', '金', '水'] as Element[])
    .filter((el) => !favored.includes(el))
    .sort((a, b) => scores[b] - scores[a]);
  return {
    dayMaster: day.gan,
    dayElement,
    scores,
    ratio,
    deLing,
    deDi,
    strong,
    label: strong ? '日主偏旺' : '日主偏弱',
    favored,
    avoid,
    note: '简化扶抑：天干计 1，藏干按本气 1、中气 0.6、余气 0.3，月支藏干再乘 1.5。得令看月支本气，得地看日干十二长生是否落入长生、冠带、临官、帝旺。偏旺取官杀、食伤、财，偏弱取印与比劫，并按数量从少到多排列，供起名取用。这不是格局或调候断语。',
  };
}

export function chartBazi(input: BirthInput): BaziChart {
  const moment = resolveMoment(input);
  const solar = solarOf(moment.used);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  ec.setSect(input.ziHour === 'next-day' ? 1 : 2);
  const pillars: Pillar[] = [
    {
      key: 'year',
      label: '年柱',
      gan: ec.getYearGan(),
      zhi: ec.getYearZhi(),
      ganZhi: ec.getYear(),
      shiShen: ec.getYearShiShenGan(),
      hide: zipHide(ec.getYearHideGan(), ec.getYearShiShenZhi()),
      naYin: ec.getYearNaYin(),
      diShi: ec.getYearDiShi(),
      xunKong: ec.getYearXunKong(),
    },
    {
      key: 'month',
      label: '月柱',
      gan: ec.getMonthGan(),
      zhi: ec.getMonthZhi(),
      ganZhi: ec.getMonth(),
      shiShen: ec.getMonthShiShenGan(),
      hide: zipHide(ec.getMonthHideGan(), ec.getMonthShiShenZhi()),
      naYin: ec.getMonthNaYin(),
      diShi: ec.getMonthDiShi(),
      xunKong: ec.getMonthXunKong(),
    },
    {
      key: 'day',
      label: '日柱',
      gan: ec.getDayGan(),
      zhi: ec.getDayZhi(),
      ganZhi: ec.getDay(),
      shiShen: ec.getDayShiShenGan(),
      hide: zipHide(ec.getDayHideGan(), ec.getDayShiShenZhi()),
      naYin: ec.getDayNaYin(),
      diShi: ec.getDayDiShi(),
      xunKong: ec.getDayXunKong(),
    },
    {
      key: 'hour',
      label: '时柱',
      gan: ec.getTimeGan(),
      zhi: ec.getTimeZhi(),
      ganZhi: ec.getTime(),
      shiShen: ec.getTimeShiShenGan(),
      hide: zipHide(ec.getTimeHideGan(), ec.getTimeShiShenZhi()),
      naYin: ec.getTimeNaYin(),
      diShi: ec.getTimeDiShi(),
      xunKong: ec.getTimeXunKong(),
    },
  ];
  const yun = ec.getYun(input.gender === 'male' ? 1 : 0, 2);
  const yangYear = '甲丙戊庚壬'.includes(pillars[0].gan);
  const yunLabel = `${yangYear ? '阳年' : '阴年'}${input.gender === 'male' ? '男' : '女'}命，${yun.isForward() ? '顺排' : '逆排'}`;
  const daYun: DaYunRow[] = yun.getDaYun(11).map((row) => ({
    index: row.getIndex(),
    ganZhi: row.getGanZhi(),
    startYear: row.getStartYear(),
    endYear: row.getEndYear(),
    startAge: row.getStartAge(),
    endAge: row.getEndAge(),
    liuNian: row.getLiuNian().map((n) => ({
      year: n.getYear(),
      age: n.getAge(),
      ganZhi: n.getGanZhi(),
    })),
  }));
  const leap = lunar.getMonth() < 0 ? '闰' : '';
  return {
    pillars,
    gender: input.gender,
    solarText: formatYmdHm(moment.used),
    clockText: formatYmdHm(moment.clock),
    lunarText: `${lunar.getYearInChinese()}年${leap}${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    zodiac: lunar.getYearShengXiao(),
    trueSolarText: moment.deltaMinutes == null ? null : formatYmdHm(moment.used),
    deltaMinutes: moment.deltaMinutes,
    ziHour: input.ziHour,
    dayXunKong: pillars[2].xunKong,
    shenSha: commonShenSha(pillars),
    strength: readStrength(pillars),
    yunForward: yun.isForward(),
    yunLabel,
    start: {
      years: yun.getStartYear(),
      months: yun.getStartMonth(),
      days: yun.getStartDay(),
      hours: yun.getStartHour(),
      solarText: yun.getStartSolar().toYmdHms().slice(0, 16),
    },
    daYun,
  };
}

export function pillarLine(chart: BaziChart): string {
  return chart.pillars.map((p) => p.ganZhi).join(' ');
}
