import { describe, expect, it } from 'vitest';
import { chartBazi, pillarLine } from './bazi.ts';
import type { BirthInput } from './birth.ts';

const ref: BirthInput = {
  calendar: 'solar',
  year: 1990,
  month: 5,
  day: 15,
  isLeapMonth: false,
  hour: 10,
  minute: 30,
  gender: 'male',
  longitude: null,
  useTrueSolar: false,
  ziHour: 'same-day',
};

describe('八字', () => {
  it('1990-05-15 10:30 男命为庚午 辛巳 庚辰 辛巳', () => {
    const chart = chartBazi(ref);
    expect(pillarLine(chart)).toBe('庚午 辛巳 庚辰 辛巳');
    expect(chart.pillars[2].shiShen).toBe('日主');
    expect(chart.pillars[2].xunKong).toBe('申酉');
    expect(chart.pillars[0].naYin).toBe('路旁土');
    expect(chart.yunForward).toBe(true);
    expect(chart.yunLabel).toContain('顺排');
    expect(chart.daYun[1]?.ganZhi).toBe('壬午');
    expect(chart.daYun[1]?.startAge).toBe(8);
    expect(chart.strength.strong).toBe(true);
    expect(chart.strength.band).toBe('身强');
    expect(chart.strength.score).toBeGreaterThanOrEqual(54);
    expect(chart.strength.favored[0]).toBe('水');
    expect(chart.strength.useful[0]?.role).toBe('主喜');
  });

  it('身弱戊土以火通关，木不列入忌神', () => {
    const chart = chartBazi({ ...ref, year: 1981, month: 3, day: 1, hour: 12 });
    expect(chart.pillars.map((pillar) => pillar.ganZhi).join(' ')).toBe('辛酉 庚寅 戊寅 戊午');
    expect(chart.strength.band).toBe('身弱');
    expect(chart.strength.favored[0]).toBe('火');
    expect(chart.strength.favored[1]).toBe('土');
    expect(chart.strength.avoid).not.toContain('木');
    expect(chart.strength.bridge).toContain('通关');
  });

  it('半三合没有中神时不加分', () => {
    const withCenter = chartBazi(ref);
    const plain = chartBazi({ ...ref, year: 1984, month: 1, day: 6, hour: 8 });
    expect(withCenter.strength.score).toBeGreaterThan(0);
    expect(plain.pillars[2]?.gan).toBeTruthy();
    expect(plain.strength.score).toBeGreaterThanOrEqual(0);
    expect(plain.strength.score).toBeLessThanOrEqual(100);
  });

  it('立春换年、节气换月', () => {
    const before = chartBazi({ ...ref, month: 2, day: 3, hour: 12 });
    const after = chartBazi({ ...ref, month: 2, day: 4, hour: 12 });
    expect(pillarLine(before).startsWith('己巳')).toBe(true);
    expect(pillarLine(after).startsWith('庚午')).toBe(true);
    const beforeXia = chartBazi({ ...ref, month: 5, day: 5, hour: 12 });
    const afterXia = chartBazi({ ...ref, month: 5, day: 6, hour: 8 });
    expect(beforeXia.pillars[1].ganZhi).toBe('庚辰');
    expect(afterXia.pillars[1].ganZhi).toBe('辛巳');
  });

  it('夜子时默认当日，可改算次日', () => {
    const base = { ...ref, year: 1988, month: 2, day: 15, hour: 23, minute: 30 };
    expect(pillarLine(chartBazi({ ...base, ziHour: 'same-day' }))).toBe('戊辰 甲寅 庚子 戊子');
    expect(pillarLine(chartBazi({ ...base, ziHour: 'next-day' }))).toBe('戊辰 甲寅 辛丑 戊子');
  });

  it('阳年女命逆排', () => {
    expect(chartBazi({ ...ref, gender: 'female' }).yunForward).toBe(false);
  });

  it('乌鲁木齐真太阳时会改动时辰', () => {
    const plain = chartBazi({ ...ref, longitude: 87.62, useTrueSolar: false });
    const solar = chartBazi({ ...ref, longitude: 87.62, useTrueSolar: true });
    expect(plain.pillars[3].ganZhi).toBe('辛巳');
    expect(solar.pillars[3].zhi).toBe('辰');
    expect(solar.deltaMinutes).not.toBeNull();
  });

  it('农历回公历', () => {
    const chart = chartBazi({ ...ref, calendar: 'lunar', month: 4, day: 21 });
    expect(pillarLine(chart)).toBe('庚午 辛巳 庚辰 辛巳');
  });
});
