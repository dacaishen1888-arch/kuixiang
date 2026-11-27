import { describe, expect, it } from 'vitest';
import { chooseDays, dayPage } from './almanac.ts';

describe('黄历', () => {
  it('1990-05-15 有宜忌、冲煞与十二时辰', () => {
    const day = dayPage(1990, 5, 15);
    expect(day.lunarText).toContain('四月');
    expect(day.lunarText).toContain('廿一');
    expect(day.dayGz).toBe('庚辰');
    expect(day.yi.length).toBeGreaterThan(0);
    expect(day.ji.length).toBeGreaterThan(0);
    expect(day.chong).toContain('狗');
    expect(day.times.length).toBeGreaterThanOrEqual(12);
  });

  it('择日能在范围内找到祭祀吉日', () => {
    const { days } = chooseDays('rite', { year: 1990, month: 5, day: 1 }, { year: 1990, month: 5, day: 31 }, null);
    expect(days.length).toBeGreaterThan(0);
    expect(days.every((d) => d.yi.includes('祭祀'))).toBe(true);
  });
});
