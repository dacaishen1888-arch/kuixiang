import { describe, expect, it } from 'vitest';
import { SunPosition } from 'astronomy-engine';
import { natalChart } from './astrochart.ts';
import { candlesOf } from './kline.ts';
import { chartBazi } from './bazi.ts';
import { lifePalaceBranch, minorLimit } from './life-pace.ts';
import { castLiuren, heavenPlate, skyGenerals, transmit } from './liuren.ts';
import { castByNumbers, castByText, castByTime } from './meihua.ts';
import { qiongtong } from './qiongtong.ts';
import { isHalfSanhe } from './relations.ts';
import { castXiao } from './xiaoliuren.ts';
import { LENO, drawLeno, lenoArt } from './lenormand.ts';
import { profileToBirth, SAMPLE_PROFILE } from './profile.ts';

describe('半三合与调候', () => {
  it('半三合必须带子午卯酉', () => {
    expect(isHalfSanhe('子', '申')).toBe(true);
    expect(isHalfSanhe('卯', '未')).toBe(true);
    expect(isHalfSanhe('巳', '丑')).toBe(false);
    expect(isHalfSanhe('寅', '戌')).toBe(false);
    expect(isHalfSanhe('亥', '未')).toBe(false);
  });

  it('穷通宝典庚金巳月用壬', () => {
    expect(qiongtong('庚', '巳')).toContain('壬');
  });

  it('命宫由月时合看，小限男顺女逆', () => {
    expect(lifePalaceBranch('寅', '子')).toBe('寅');
    expect(minorLimit('寅', 2, 'male')).not.toBe(minorLimit('寅', 2, 'female'));
  });
});

describe('新占', () => {
  it('梅花数字 1、1 为乾，动爻有定位', () => {
    const chart = castByNumbers(1, 1);
    expect(chart.lower).toBe('乾');
    expect(chart.upper).toBe('乾');
    expect(chart.moving).toBeGreaterThan(0);
    expect(castByTime(2024, 1, 1, 0).original.name.length).toBeGreaterThan(0);
    expect(castByText('春')?.body).toBeTruthy();
  });

  it('大六壬贼克只取一克，伏吟天地同盘', () => {
    const plate = heavenPlate('子', '子');
    expect(plate['午']).toBe('午');
    const fu = transmit('甲', '子', plate);
    expect(fu.name).toBe('伏吟');
    const fan = transmit('甲', '子', heavenPlate('午', '子'));
    expect(['反吟', '贼克', '元首', '比用', '涉害']).toContain(fan.name);
    const ancient = castLiuren('甲', '子', '寅', '申');
    expect(ancient.general).toBe('亥');
    expect(ancient.transmit.branches.join('')).toBe('申亥寅');
    expect(['贼克', '元首']).toContain(ancient.transmit.name);
    const opposed = transmit('甲', '子', heavenPlate('午', '子'));
    expect(opposed.name).toBe('反吟');
    expect(skyGenerals('甲', '巳')['丑']).toBe('贵人');
    const seen = new Set<string>();
    const stems = '甲乙丙丁戊己庚辛壬癸';
    const branches = '子丑寅卯辰巳午未申酉戌亥';
    for (const stem of stems) for (const day of branches) for (const month of branches) for (const hour of branches) {
      seen.add(castLiuren(stem, day, month, hour).transmit.name);
    }
    for (const name of ['贼克', '比用', '涉害', '蒿矢', '昂星', '别责', '八专', '伏吟', '反吟']) {
      expect(seen.has(name)).toBe(true);
    }
  });

  it('小六壬正月初一子时落在大安', () => {
    expect(castXiao(1, 1, 0).hour).toBe('大安');
  });

  it('雷诺曼三十六张且同一种子稳定', () => {
    expect(LENO).toHaveLength(36);
    expect(new Set(LENO.map((_, index) => lenoArt(index))).size).toBe(36);
    expect(drawLeno(9, 9).map((card) => card.name)).toEqual(drawLeno(9, 9).map((card) => card.name));
  });

  it('星盘太阳在金牛附近，K线有开收', () => {
    const sun = SunPosition(new Date(Date.UTC(1990, 4, 15, 2, 30))).elon;
    expect(sun).toBeGreaterThan(40);
    expect(sun).toBeLessThan(70);
    const chart = natalChart(new Date(Date.UTC(1990, 4, 15, 2, 30)), 121.47, 31.23, 'whole');
    expect(chart.planets[0]?.sign).toBe('金牛');
    expect(chart.planets).toHaveLength(10);
    const placed = natalChart(new Date(Date.UTC(1990, 4, 15, 2, 30)), 121.47, 31.23, 'placidus');
    expect(Math.round(placed.houses[9])).toBe(Math.round(placed.mc));
    expect(placed.aspects.length).toBeGreaterThan(0);
    const rows = candlesOf(chartBazi(profileToBirth(SAMPLE_PROFILE)));
    expect(rows.length).toBeGreaterThan(10);
    expect(rows[0]?.high).toBeGreaterThanOrEqual(rows[0]?.low ?? 0);
  });
});
