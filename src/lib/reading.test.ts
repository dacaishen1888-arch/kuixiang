import { describe, expect, it } from 'vitest';
import { chartBazi } from './bazi.ts';
import type { BirthInput } from './birth.ts';
import { chartFromLines } from './liuyao.ts';
import { matchCharts } from './match.ts';
import { chartQimen } from './qimen.ts';
import { readBazi, patternName, tenGod } from './read-bazi.ts';
import { readHouse, readNaming, readSign } from './read-extra.ts';
import { readLiuyao } from './read-liuyao.ts';
import { readMatch } from './read-match.ts';
import { readQimen } from './read-qimen.ts';
import { dreamAction, readLot, readTarot } from './read-advice.ts';
import { drawLot } from './lots.ts';
import { drawTarot } from './tarot.ts';
import { readZiwei } from './read-ziwei.ts';
import { readingText } from './reading.ts';
import { chartHouse, mingGua } from './fengshui.ts';
import { nameAdvice, scoreName } from './naming.ts';
import { chartZiwei } from './ziwei.ts';
import { sunSign } from './zodiac.ts';

const male: BirthInput = {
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

const female: BirthInput = { ...male, gender: 'female', year: 1991, month: 6, day: 1 };

describe('解读规则', () => {
  it('十神按阴阳五行取，庚见辛为劫财、见丙为七杀', () => {
    expect(tenGod('庚', '辛')).toBe('劫财');
    expect(tenGod('庚', '丙')).toBe('七杀');
    expect(tenGod('庚', '庚')).toBe('比肩');
  });

  it('八字解读写出评分依据、格局和分段', () => {
    const chart = chartBazi(male);
    const reading = readBazi(chart, 2026);
    const text = readingText(reading);
    expect(reading.blocks.map((item) => item.title)).toEqual([
      '一句话', '什么是四柱', '日主强弱', '喜用与忌神', '格局', '十神与柱位', '五行旺衰', '神煞', '纳音与空亡', '性格', '事业', '财运', '婚姻', '健康', '大运分步', '当前大运与流年', '流月与今日', '人生关键年份', '调候', '命宫与小限', '准确度', '化解与趋避',
    ]);
    expect(text).toContain('日主偏旺');
    expect(text).toContain('得令');
    expect(text).toContain('22%');
    expect(text).toContain(patternName(chart));
    expect(patternName(chart)).toBe('七杀格');
    expect(text).toContain('喜用');
    expect(text).toContain('2026');
    expect(text).toContain('什么是四柱');
    expect(text).toContain('通关');
    expect(text).toContain('当前大运');
    expect(text).toContain('纳音');
    expect(text).toContain('颜色可用');
    expect(text).toContain('不必另买法器');
    expect(text.endsWith('仅供文化参考')).toBe(true);
    expect(readingText(readBazi(chart, 2026))).toBe(text);
  });

  it('紫微解读覆盖命宫、十二宫和生年四化', () => {
    const chart = chartZiwei({ ...male, ziHour: 'next-day' }, 1991);
    const text = readingText(readZiwei(chart));
    expect(text).toContain('破军');
    expect(text).toContain('火六局');
    for (const name of ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '财帛']) {
      expect(text).toContain(name);
    }
    expect(chart.palaces).toHaveLength(12);
    expect(text).toContain('太阳');
    expect(text).toContain('化禄');
    expect(text).toContain('三方四正');
    expect(text).toContain('大限');
    expect(text).toContain('化解与趋避');
    expect(text).toContain('化忌');
  });

  it('奇门按用神所落宫写出门星神和方位', () => {
    const chart = chartQimen({ year: 1990, month: 5, day: 15, hour: 10, minute: 30 });
    const text = readingText(readQimen(chart, 'ask'));
    expect(chart.label).toContain('阳遁');
    expect(text).toContain('值符');
    expect(text).toContain('门');
    expect(text).toContain('方位');
    const work = readingText(readQimen(chart, 'work'));
    expect(work).toContain('开门');
    expect(text).toContain('化解与趋避');
    expect(text).toContain('时辰');
  });

  it('六爻乾卦引用卦辞并指出世爻用神', () => {
    const chart = chartFromLines([7, 7, 7, 7, 7, 7], '甲');
    const text = readingText(readLiuyao(chart));
    expect(text).toContain('元亨利贞');
    expect(text).toContain('上爻');
    expect(text).toContain('用神');
    expect(chart.lines[5]?.marker).toBe('世');
    expect(text).toContain('无动爻');
    expect(text).toContain('应期');
    expect(text).toContain('宜等待');
  });

  it('合婚解读沿用评分并说明双方日主', () => {
    const result = matchCharts(male, female);
    const text = readingText(readMatch(male, female));
    expect(text).toContain(`${result.total}`);
    expect(text).toContain(result.label);
    expect(text).toContain('六合');
    expect(text).toContain(chartBazi(male).pillars[2].gan);
    expect(text).toContain(chartBazi(female).pillars[2].gan);
    expect(text).toContain(chartBazi(male).zodiac);
    expect(text).toContain('化解与趋避');
    expect(text).toContain('冲');
  });

  it('星座、户型和起名都有成段说明', () => {
    const sign = sunSign(7, 23);
    expect(readingText(readSign(sign, '白羊'))).toContain('狮子');
    const house = chartHouse('子');
    const gua = mingGua(1990, 'male');
    expect(readingText(readHouse(house, gua))).toContain('动线');
    const advice = nameAdvice(male);
    const score = scoreName('李', '清和', advice.favored, advice.avoid);
    const named = readingText(readNaming(advice, score));
    expect(named).toContain('喜用');
    expect(named).toContain('李清和');
    expect(readingText(readNaming(advice, null))).toContain('还没有指定名字');
  });

  it('灵签、塔罗和解梦给出行动建议', () => {
    const lot = drawLot(7);
    const lotText = readingText(readLot(lot));
    expect(lotText).toContain('化解与趋避');
    expect(lotText).not.toContain('开光');
    const cards = drawTarot(3, 3);
    const tarotText = readingText(readTarot(cards));
    expect(tarotText).toContain('宜');
    expect(dreamAction('自然')).toContain('收拾');
  });
});
