import { describe, expect, it } from 'vitest';
import type { BirthInput } from './birth.ts';
import { generateNames, nameAdvice, reduce81, scoreName, wuGe } from './naming.ts';
import { kangxiStrokes } from './strokes.ts';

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

describe('起名', () => {
  it('康熙笔画按繁体', () => {
    expect(kangxiStrokes('李')).toBe(7);
    expect(kangxiStrokes('明')).toBe(8);
    expect(kangxiStrokes('张')).toBe(11);
    expect(kangxiStrokes('华')).toBe(14);
    expect(kangxiStrokes('万')).toBe(15);
  });

  it('五格外格公式', () => {
    const ou = kangxiStrokes('欧') ?? 0;
    const yang = kangxiStrokes('阳') ?? 0;
    const qing = kangxiStrokes('清') ?? 0;
    const he = kangxiStrokes('和') ?? 0;
    const ge = wuGe([ou, yang, qing, he], 2);
    expect(ge.tian).toBe(ou + yang);
    expect(ge.ren).toBe(yang + qing);
    expect(ge.di).toBe(qing + he);
    expect(ge.zong).toBe(ou + yang + qing + he);
    expect(ge.wai).toBe(ou + he);
    const single = wuGe([4, 8], 1);
    expect(single.tian).toBe(5);
    expect(single.ren).toBe(12);
    expect(single.di).toBe(9);
    expect(single.wai).toBe(2);
    expect(reduce81(82)).toBe(2);
    expect(reduce81(81)).toBe(81);
  });

  it('能给示例命盘生成候选并给手输名字打分', () => {
    const advice = nameAdvice(ref);
    expect(advice.favored).toContain('水');
    const names = generateNames('李', 'male', 2, advice.favored, advice.avoid, 8);
    expect(names.length).toBeGreaterThan(0);
    expect(names[0]?.total).toBeGreaterThan(0);
    const scored = scoreName('李', '明', ['水', '木'], ['金']);
    expect(scored.strokes).toEqual([7, 8]);
    expect(scored.ge.map((g) => g.name)).toEqual(['天格', '人格', '地格', '外格', '总格']);
    expect(scored.total).toBeGreaterThanOrEqual(0);
    expect(scored.total).toBeLessThanOrEqual(100);
    expect(ref.year).toBe(1990);
  });
});
