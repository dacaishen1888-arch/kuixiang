import { describe, expect, it } from 'vitest';
import { bearingOf, cellMark, chooseDays, dayPage, monthGrid, termLine } from './almanac.ts';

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

  it('闰月不重复「闰」', () => {
    const day = dayPage(2025, 7, 25);
    expect(day.lunarText).toBe('二〇二五年闰六月初一');
    expect(day.lunarMonthName).toBe('闰六月');
    expect(cellMark(day).text).toBe('闰六月');
  });

  it('2026年12月标出节气、节日和初一', () => {
    const byDay = new Map(monthGrid(2026, 12).filter((cell) => cell.inMonth).map((cell) => [cell.day, cell]));
    expect(byDay.get(1)?.mark).toBe('廿三');
    expect(byDay.get(7)?.mark).toBe('大雪');
    expect(byDay.get(7)?.markKind).toBe('term');
    expect(byDay.get(9)?.mark).toBe('冬月');
    expect(byDay.get(9)?.markKind).toBe('month');
    expect(byDay.get(22)?.mark).toBe('冬至');
    expect(byDay.get(24)?.mark).toBe('平安夜');
    expect(byDay.get(24)?.markKind).toBe('festival');
    expect(byDay.get(25)?.mark).toBe('圣诞节');
    expect(termLine(dayPage(2026, 12, 1))).toBe('小雪已过9日，距大雪还有6日');
    expect(termLine(dayPage(2026, 12, 7))).toBe('本日大雪');
  });

  it('财喜福方位沿用历法原文', () => {
    const day = dayPage(2026, 12, 1);
    expect(day.cai).toBe('正北（坎）');
    expect(day.xi).toBe('东北（艮）');
    expect(day.fu).toBe('正北（坎）');
    expect(bearingOf(day.cai)).toBe('正北');
    expect(bearingOf(day.xi)).toBe('东北');
    expect(bearingOf('不存在')).toBeNull();
    expect(day.yi).toContain('开市');
    expect(day.ji).toContain('安葬');
  });

  it('过长的公历节日留在全日列表，不塞进格子', () => {
    const day = dayPage(2026, 3, 15);
    expect(day.festivals).toContain('消费者权益日');
    expect(cellMark(day).kind).not.toBe('festival');
    const summer = dayPage(2026, 6, 21);
    expect(summer.jieqi).toBe('夏至');
    expect(summer.festivals).toContain('父亲节');
    expect(cellMark(summer)).toEqual({ text: '夏至', kind: 'term' });
  });
});
