import { describe, expect, it } from 'vitest';
import { dayPage } from './almanac.ts';
import { chartBazi } from './bazi.ts';
import type { BirthInput } from './birth.ts';
import { sanFangSiZheng } from './ziwei.ts';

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

describe('神煞与黄历细项', () => {
  it('1990-05-15 命盘带出天德、月德、华盖、将星、劫煞、亡神', () => {
    const names = chartBazi(ref).shenSha.map((item) => item.name);
    expect(names).toEqual(expect.arrayContaining(['天德', '月德', '华盖（日）', '将星（年）', '劫煞（日）', '亡神（年）']));
  });

  it('黄历彭祖与吉神凶煞来自历法库', () => {
    const day = dayPage(1990, 5, 15);
    expect(day.pengZuGan).toBe('庚不经络织机虚张');
    expect(day.pengZuZhi).toBe('辰不哭泣必主重丧');
    expect(day.jiShen).toContain('月德');
    expect(day.xiongSha).toContain('月煞');
  });

  it('子宫三方四正为子辰申午', () => {
    expect(sanFangSiZheng('子').slice().sort()).toEqual(['午', '子', '申', '辰'].sort());
  });
});
