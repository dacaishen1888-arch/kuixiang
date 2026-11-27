import { describe, expect, it } from 'vitest';
import { chartQimen } from './qimen.ts';

describe('奇门', () => {
  it('1990-05-15 10:30 阳遁上元四局', () => {
    const chart = chartQimen({ year: 1990, month: 5, day: 15, hour: 10, minute: 30 });
    expect(chart.label).toBe('阳遁上元四局');
    expect(chart.dun).toBe('阳');
    expect(chart.yuan).toBe('上元');
    expect(chart.ju).toBe(4);
    expect(chart.jieqi).toBe('立夏');
    expect(chart.xunShou).toBe('甲戌');
    expect(chart.xunKong).toBe('申酉');
    expect(chart.zhiFu).toBe('天芮');
    expect(chart.zhiShi).toBe('死门');
    expect(chart.hourGanZhi).toBe('辛巳');
    const at = (n: number) => chart.palaces.find((p) => p.palace === n);
    expect(at(7)?.heavenStems.slice().sort()).toEqual(['丙', '己']);
    expect(at(7)?.earthStem).toBe('辛');
    expect(at(7)?.star).toBe('天芮');
    expect(at(7)?.starExtra).toBe('天禽');
    expect(at(7)?.god).toBe('值符');
    expect(at(7)?.leadStar).toBe(true);
    expect(at(4)?.door).toBe('死');
    expect(at(4)?.leadDoor).toBe(true);
    expect(at(4)?.heavenStems).toEqual(['乙']);
    expect(at(1)?.heavenStems).toEqual(['庚']);
    expect(at(1)?.star).toBe('天心');
    expect(at(5)?.star).toBe('天禽');
    expect(at(5)?.earthStem).toBe('己');
    expect(at(2)?.kong).toContain('申');
    expect(at(7)?.kong).toContain('酉');
    expect(chart.horseHour).toBe('亥');
  });

  it('同日申时改用时旬，与日旬区分', () => {
    const chart = chartQimen({ year: 1990, month: 5, day: 15, hour: 16, minute: 0 });
    expect(chart.hourGanZhi).toBe('甲申');
    expect(chart.xunShou).toBe('甲申');
    expect(chart.xunKong).toBe('午未');
    expect(chart.zhiFu).toBe('天心');
    expect(chart.zhiShi).toBe('开门');
    expect(chart.patterns.some((p) => p.name === '九星伏吟')).toBe(true);
  });

  it('符头跨过夏至后改阴遁，跨节的上一元仍用芒种', () => {
    const straddling = chartQimen({ year: 1990, month: 6, day: 22, hour: 12, minute: 0 });
    expect(straddling.jieqi).toBe('芒种');
    expect(straddling.dun).toBe('阳');
    const chart = chartQimen({ year: 1990, month: 6, day: 23, hour: 12, minute: 0 });
    expect(chart.futou).toBe('己未');
    expect(chart.label).toBe('阴遁下元六局');
    expect(chart.dun).toBe('阴');
    expect(chart.ju).toBe(6);
  });
});
