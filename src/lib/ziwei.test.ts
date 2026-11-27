import { describe, expect, it } from 'vitest';
import type { BirthInput } from './birth.ts';
import { chartZiwei, formatMutagen } from './ziwei.ts';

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
  ziHour: 'next-day',
};

describe('紫微', () => {
  it('命宫戊子破军，火六局，庚年四化', () => {
    const chart = chartZiwei(ref, 1991);
    const soul = chart.palaces.find((p) => p.name === '命宫');
    expect(chart.fiveElements).toBe('火六局');
    expect(chart.soulPalace).toBe('戊子');
    expect(soul?.major.map((s) => s.name)).toEqual(['破军']);
    expect(soul?.major[0]?.brightness).toBe('庙');
    const muts = chart.palaces.flatMap((p) =>
      [...p.major, ...p.minor, ...p.adjective].filter((s) => s.mutagen).map((s) => `${s.name}${s.mutagen}`),
    );
    expect(muts).toEqual(expect.arrayContaining(['太阳禄', '武曲权', '太阴科', '天同忌']));
    expect(chart.soul).toBe('贪狼');
    expect(formatMutagen(['太阳', '武曲', '太阴', '天同'])).toContain('太阳化禄');
  });

  it('10:30 不受晚子时分日影响', () => {
    const a = chartZiwei({ ...ref, ziHour: 'same-day' }, 1991);
    const b = chartZiwei({ ...ref, ziHour: 'next-day' }, 1991);
    expect(a.soulPalace).toBe(b.soulPalace);
    expect(a.fiveElements).toBe(b.fiveElements);
  });
});
