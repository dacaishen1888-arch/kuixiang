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

export type UsefulGod = { element: Element; role: '主喜' | '辅喜'; reason: string };

export type StrengthReading = {
  dayMaster: string;
  dayElement: Element;
  scores: ElementScores;
  ratio: number;
  score: number;
  deLing: boolean;
  deDi: boolean;
  deShi: boolean;
  deSheng: boolean;
  roots: number;
  strong: boolean;
  band: '身强' | '身弱' | '从强' | '从弱' | '中和';
  label: string;
  favored: Element[];
  avoid: Element[];
  useful: UsefulGod[];
  bridge: string;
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

const BRANCH_HIDE: Record<string, string[]> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
  辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'],
  申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};
const ROOT_WEIGHT = [14, 8, 4];
const STEM_HE: Record<string, { pair: string; to: Element }> = {
  甲: { pair: '己', to: '土' }, 己: { pair: '甲', to: '土' },
  乙: { pair: '庚', to: '金' }, 庚: { pair: '乙', to: '金' },
  丙: { pair: '辛', to: '水' }, 辛: { pair: '丙', to: '水' },
  丁: { pair: '壬', to: '木' }, 壬: { pair: '丁', to: '木' },
  戊: { pair: '癸', to: '火' }, 癸: { pair: '戊', to: '火' },
};
const BRANCH_HE: Record<string, { pair: string; to: Element }> = {
  子: { pair: '丑', to: '土' }, 丑: { pair: '子', to: '土' },
  寅: { pair: '亥', to: '木' }, 亥: { pair: '寅', to: '木' },
  卯: { pair: '戌', to: '火' }, 戌: { pair: '卯', to: '火' },
  辰: { pair: '酉', to: '金' }, 酉: { pair: '辰', to: '金' },
  巳: { pair: '申', to: '水' }, 申: { pair: '巳', to: '水' },
  午: { pair: '未', to: '火' }, 未: { pair: '午', to: '火' },
};
const SANHE: { set: string[]; to: Element; center: string }[] = [
  { set: ['申', '子', '辰'], to: '水', center: '子' },
  { set: ['寅', '午', '戌'], to: '火', center: '午' },
  { set: ['亥', '卯', '未'], to: '木', center: '卯' },
  { set: ['巳', '酉', '丑'], to: '金', center: '酉' },
];
const SANHUI: { set: string[]; to: Element }[] = [
  { set: ['寅', '卯', '辰'], to: '木' },
  { set: ['巳', '午', '未'], to: '火' },
  { set: ['申', '酉', '戌'], to: '金' },
  { set: ['亥', '子', '丑'], to: '水' },
];
const CLASH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const HARM: Record<string, string> = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };
const BREAK: Record<string, string> = { 子: '酉', 酉: '子', 午: '卯', 卯: '午', 辰: '丑', 丑: '辰', 寅: '亥', 亥: '寅', 巳: '申', 申: '巳', 未: '戌', 戌: '未' };
const PUNISH = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯'], ['辰', '辰'], ['午', '午'], ['酉', '酉'], ['亥', '亥']];

function monthSupports(monthMain: Element, target: Element): boolean {
  return monthMain === target || SHENG[monthMain] === target;
}

function readStrength(pillars: Pillar[]): StrengthReading {
  const day = pillars[2];
  const month = pillars[1];
  const dayElement = GAN_EL[day.gan];
  const scores = scoreElements(pillars);
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const ratio = scores[dayElement] / total;
  const monthMain = GAN_EL[month.hide[0]?.gan ?? '戊'];
  const branches = pillars.map((pillar) => pillar.zhi);
  const stems = pillars.map((pillar) => pillar.gan);
  const deLing = monthMain === dayElement;
  const deSheng = SHENG[monthMain] === dayElement || pillars.some((pillar, index) => index !== 2 && GAN_EL[pillar.gan] === parentOf(dayElement));
  const deShi = stems.filter((gan, index) => index !== 2 && GAN_EL[gan] === dayElement).length > 0;
  const deDi = STRONG_STAGE.has(day.diShi);
  let score = deLing ? 34 : SHENG[monthMain] === dayElement ? 16 : KE[dayElement] === monthMain ? 8 : SHENG[dayElement] === monthMain ? 4 : 0;
  let roots = 0;
  pillars.forEach((pillar) => {
    const hide = BRANCH_HIDE[pillar.zhi] ?? [];
    hide.forEach((gan, index) => {
      if (GAN_EL[gan] !== dayElement) return;
      const base = (pillar.key === 'month' ? ROOT_WEIGHT[index] ?? 4 : (ROOT_WEIGHT[index] ?? 4) * 0.65);
      const hit = branches.some((other) => other !== pillar.zhi && (CLASH[pillar.zhi] === other || HARM[pillar.zhi] === other || BREAK[pillar.zhi] === other));
      const punished = PUNISH.some((group) => group.includes(pillar.zhi) && group.filter((item) => branches.includes(item)).length >= Math.min(2, group.length));
      const factor = CLASH[pillar.zhi] && branches.includes(CLASH[pillar.zhi]) ? 0.45 : hit || punished ? 0.75 : 1;
      score += base * factor;
      roots += 1;
    });
  });
  let peers = 0;
  stems.forEach((gan, index) => {
    if (index === 2) return;
    const el = GAN_EL[gan];
    if (el === dayElement) {
      score += 8;
      peers += 1;
    } else if (el === parentOf(dayElement)) score += 5;
    else if (KE[el] === dayElement) score -= 4;
    else if (SHENG[dayElement] === el) score -= 2;
  });
  if (peers >= 2 && roots >= 2) score += 18;
  if (['临官', '帝旺'].includes(day.diShi)) score += 10;
  else if (['长生', '冠带'].includes(day.diShi)) score += 6;
  else if (['死', '绝', '病'].includes(day.diShi)) score -= 3;
  for (const item of SANHUI) {
    if (item.set.every((zhi) => branches.includes(zhi))) score += item.to === dayElement ? 12 : SHENG[item.to] === dayElement ? 6 : KE[item.to] === dayElement ? -6 : 0;
  }
  for (const item of SANHE) {
    const count = item.set.filter((zhi) => branches.includes(zhi)).length;
    const half = count === 2 && item.set.filter((zhi) => branches.includes(zhi)).some((zhi) => zhi === item.center);
    if (count === 3 || half) {
      const gain = count === 3 ? 8 : 5;
      score += item.to === dayElement ? gain : SHENG[item.to] === dayElement ? gain / 2 : KE[item.to] === dayElement ? -gain / 2 : 0;
    }
  }
  const stemHe = STEM_HE[day.gan];
  if (stemHe && stems.includes(stemHe.pair)) {
    const transforms = monthSupports(monthMain, stemHe.to);
    score += transforms ? (stemHe.to === dayElement || SHENG[stemHe.to] === dayElement ? 6 : -8) : -3;
  }
  for (const pillar of pillars) {
    const he = BRANCH_HE[pillar.zhi];
    if (!he || !branches.includes(he.pair) || !monthSupports(monthMain, he.to)) continue;
    score += he.to === dayElement ? 4 : SHENG[he.to] === dayElement ? 2 : KE[he.to] === dayElement ? -3 : 0;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const support = scores[dayElement] + scores[parentOf(dayElement)];
  const pressure = scores[controlledBy(dayElement)] + scores[SHENG[dayElement]] + scores[KE[dayElement]];
  const followWeak = score < 30 && support < pressure * 0.45 && roots === 0;
  const followStrong = score > 84 && scores[SHENG[dayElement]] + scores[KE[dayElement]] + scores[controlledBy(dayElement)] < 1.2;
  const band = followWeak ? '从弱' : followStrong ? '从强' : score >= 54 ? '身强' : score <= 42 ? '身弱' : '中和';
  const strong = band === '身强' || band === '从强' || (band === '中和' && (deLing || deDi));
  const seal = parentOf(dayElement);
  const drain = SHENG[dayElement];
  const wealth = KE[dayElement];
  const kill = controlledBy(dayElement);
  const attackFeedsSeal = SHENG[kill] === seal && scores[kill] >= scores[seal] && scores[seal] <= scores[dayElement];
  const useful: UsefulGod[] = [];
  let bridge = '';
  if (band === '从弱') {
    const leader = (Object.keys(scores) as Element[]).sort((a, b) => scores[b] - scores[a])[0] ?? kill;
    useful.push({ element: leader, role: '主喜', reason: `日主无根，从${leader}的气势，不再用印比硬扶。` });
  } else if (!strong && attackFeedsSeal) {
    useful.push({ element: seal, role: '主喜', reason: `${seal}是印星，又是通关：${kill}生${seal}，${seal}再生日主。` });
    useful.push({ element: dayElement, role: '辅喜', reason: `${dayElement}是比劫，用来接住印星生出的气。` });
    bridge = `${kill}直接克身，所以不能单独当喜用。通关是中间有${seal}，${kill}就转去生印。两个喜用一起用：先取${seal}，再用${dayElement}。`;
  } else if (!strong) {
    useful.push({ element: seal, role: '主喜', reason: `${seal}是印星，身弱先要被生。` });
    useful.push({ element: dayElement, role: '辅喜', reason: `${dayElement}是比劫，印生之后需要同类来稳住。` });
    bridge = '主喜和辅喜都可用。先用印，比劫用来接住，不必二选一。';
  } else {
    const pool = scores[kill] > scores[dayElement] ? [drain, wealth] : [drain, wealth, kill];
    const ranked = pool.slice().sort((a, b) => scores[a] - scores[b]);
    useful.push({ element: ranked[0] ?? drain, role: '主喜', reason: `${ranked[0] === drain ? '食伤泄秀' : ranked[0] === wealth ? '财星耗身' : '官杀制身'}，身旺先取盘上较缺的这一行。` });
    useful.push({ element: ranked[1] ?? wealth, role: '辅喜', reason: `${ranked[1] === wealth ? '财星接住泄出来的气' : '第二喜用用来把主喜生出的气用掉'}。` });
    bridge = '两个喜用都可用。先安排主喜的行业和作息，辅喜负责承接，不必只留一个。';
  }
  const favored = useful.map((item) => item.element);
  const soft = attackFeedsSeal ? kill : null;
  const avoid = (['木', '火', '土', '金', '水'] as Element[])
    .filter((el) => !favored.includes(el) && el !== soft)
    .sort((a, b) => scores[b] - scores[a]);
  const label = band === '从弱' || band === '从强' ? band : strong ? '身强（日主偏旺）' : band === '中和' ? '中和' : '身弱（日主偏弱）';
  return {
    dayMaster: day.gan,
    dayElement,
    scores,
    ratio,
    score,
    deLing,
    deDi,
    deShi,
    deSheng,
    roots,
    strong,
    band,
    label,
    favored,
    avoid,
    useful,
    bridge,
    note: `强弱分 ${score}。月令权重最高，再计通根 ${roots} 处、透干、得地、得势、得生。天干五合与地支六合只在月令支持化神时合化，否则只算合绊。半三合必须带子午卯酉。这是扶抑的简化判断，不是唯一流派。`,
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
