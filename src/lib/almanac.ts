import { Solar } from 'lunar-javascript';
import { pad2 } from './solar-time.ts';

export type TimeLuck = {
  ganZhi: string;
  zhi: string;
  luck: string;
  range: string;
  yi: string[];
  ji: string[];
};

export type DayPage = {
  year: number;
  month: number;
  day: number;
  week: string;
  lunarText: string;
  lunarYear: number;
  zodiac: string;
  yearGz: string;
  monthGz: string;
  dayGz: string;
  yi: string[];
  ji: string[];
  chong: string;
  sha: string;
  cai: string;
  xi: string;
  fu: string;
  jieqi: string;
  prevJie: string;
  nextJie: string;
  tianShenLuck: string;
  zhiXing: string;
  pengZuGan: string;
  pengZuZhi: string;
  jiShen: string[];
  xiongSha: string[];
  times: TimeLuck[];
};

export type Activity = { id: string; label: string; term: string };

export const ACTIVITIES: Activity[] = [
  { id: 'marry', label: '嫁娶', term: '嫁娶' },
  { id: 'move', label: '搬家', term: '移徙' },
  { id: 'enter', label: '入宅', term: '入宅' },
  { id: 'open', label: '开业', term: '开市' },
  { id: 'contract', label: '签约', term: '立券' },
  { id: 'travel', label: '出行', term: '出行' },
  { id: 'house', label: '置业', term: '纳财' },
  { id: 'ground', label: '动土', term: '动土' },
  { id: 'build', label: '修造', term: '修造' },
  { id: 'pray', label: '祈福', term: '祈福' },
  { id: 'rite', label: '祭祀', term: '祭祀' },
  { id: 'bed', label: '安床', term: '安床' },
  { id: 'light', label: '开光', term: '开光' },
  { id: 'study', label: '入学', term: '入学' },
  { id: 'plant', label: '栽种', term: '栽种' },
  { id: 'burial', label: '安葬', term: '安葬' },
];

const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

export function dayPage(year: number, month: number, day: number): DayPage {
  const solar = Solar.fromYmdHms(year, month, day, 12, 0, 0);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();
  ec.setSect(2);
  const leap = lunar.getMonth() < 0 ? '闰' : '';
  const prev = lunar.getPrevJieQi();
  const next = lunar.getNextJieQi();
  return {
    year,
    month,
    day,
    week: WEEK[solar.getWeek()] ?? '',
    lunarText: `${lunar.getYearInChinese()}年${leap}${lunar.getMonthInChinese()}月${lunar.getDayInChinese()}`,
    lunarYear: lunar.getYear(),
    zodiac: lunar.getYearShengXiao(),
    yearGz: ec.getYear(),
    monthGz: ec.getMonth(),
    dayGz: ec.getDay(),
    yi: lunar.getDayYi(2),
    ji: lunar.getDayJi(2),
    chong: lunar.getDayChongDesc(),
    sha: lunar.getDaySha(),
    cai: `${lunar.getPositionCaiDesc()}（${lunar.getPositionCai()}）`,
    xi: `${lunar.getPositionXiDesc()}（${lunar.getPositionXi()}）`,
    fu: `${lunar.getPositionFuDesc()}（${lunar.getPositionFu()}）`,
    jieqi: lunar.getJieQi(),
    prevJie: `${prev.getName()} ${prev.getSolar().toYmdHms().slice(0, 16)}`,
    nextJie: `${next.getName()} ${next.getSolar().toYmdHms().slice(0, 16)}`,
    tianShenLuck: lunar.getDayTianShenLuck(),
    zhiXing: lunar.getZhiXing(),
    pengZuGan: lunar.getPengZuGan(),
    pengZuZhi: lunar.getPengZuZhi(),
    jiShen: lunar.getDayJiShen(),
    xiongSha: lunar.getDayXiongSha(),
    times: lunar.getTimes().map((t) => ({
      ganZhi: t.getGanZhi(),
      zhi: t.getZhi(),
      luck: t.getTianShenLuck(),
      range: `${t.getMinHm()}–${t.getMaxHm()}`,
      yi: t.getYi(),
      ji: t.getJi(),
    })),
  };
}

export type MonthCell = {
  year: number;
  month: number;
  day: number;
  inMonth: boolean;
  lunarDay: string;
  dayGz: string;
  luck: string;
  jieqi: string;
};

export function monthGrid(year: number, month: number): MonthCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = first.getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const offset = i - start;
    const date = new Date(Date.UTC(year, month - 1, 1 + offset));
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth() + 1;
    const d = date.getUTCDate();
    const page = dayPage(y, m, d);
    cells.push({
      year: y,
      month: m,
      day: d,
      inMonth: offset >= 0 && offset < days,
      lunarDay: page.jieqi || page.lunarText.slice(page.lunarText.indexOf('月') + 1),
      dayGz: page.dayGz,
      luck: page.tianShenLuck,
      jieqi: page.jieqi,
    });
  }
  return cells;
}

export type ChosenDay = DayPage & { clash: boolean };

export function chooseDays(
  activityId: string,
  start: { year: number; month: number; day: number },
  end: { year: number; month: number; day: number },
  avoidBranch: string | null,
): { days: ChosenDay[]; truncated: boolean } {
  const activity = ACTIVITIES.find((a) => a.id === activityId) ?? ACTIVITIES[0];
  const from = Date.UTC(start.year, start.month - 1, start.day);
  const to = Date.UTC(end.year, end.month - 1, end.day);
  const span = Math.round((to - from) / 86400000);
  const limited = Math.min(Math.max(span, 0), 366);
  const days: ChosenDay[] = [];
  for (let i = 0; i <= limited; i++) {
    const date = new Date(from + i * 86400000);
    const page = dayPage(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    if (!page.yi.includes(activity.term) || page.ji.includes(activity.term)) continue;
    const clash = avoidBranch ? page.chong.includes(avoidBranch) : false;
    days.push({ ...page, clash });
  }
  return { days, truncated: span > 366 };
}

export function iso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}
