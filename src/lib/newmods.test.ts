import { describe, expect, it } from 'vitest';
import { DREAMS, searchDreams } from './dreams.ts';
import { bookSize, catalogOk, castByTime, chartFromLines } from './liuyao.ts';
import { drawLot, LOTS } from './lots.ts';
import { matchCharts } from './match.ts';
import { profileToBirth, SAMPLE_PROFILE } from './profile.ts';
import { DECK, drawTarot } from './tarot.ts';
import { pairSigns, sunSign } from './zodiac.ts';

describe('新模块', () => {
  it('灵签不少于五十支且同一种子稳定', () => {
    expect(LOTS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(LOTS.map((item) => item.id)).size).toBe(LOTS.length);
    expect(LOTS.every((item) => item.poem && item.explain && item.work && item.wealth && item.marriage && item.health && item.travel)).toBe(true);
    expect(drawLot(7).id).toBe(drawLot(7).id);
  });

  it('解梦不少于三百条，多词取并集', () => {
    expect(DREAMS.length).toBeGreaterThanOrEqual(300);
    const hit = searchDreams('水 桥');
    expect(hit.some((item) => item.word.includes('水') || item.text.includes('水'))).toBe(true);
    expect(hit.length).toBeGreaterThan(1);
  });

  it('合婚年支六合给满分档', () => {
    const left = profileToBirth({ ...SAMPLE_PROFILE, year: 1990, month: 5, day: 15 });
    const right = profileToBirth({ ...SAMPLE_PROFILE, gender: 'female', year: 1991, month: 6, day: 1 });
    const result = matchCharts(left, right);
    expect(result.parts).toHaveLength(6);
    expect(result.parts[0]?.detail).toContain('六合');
    expect(result.parts[0]?.score).toBe(100);
    expect(result.total).toBeLessThanOrEqual(100);
    expect(result.parts.every((part) => part.score <= 100)).toBe(true);
  });

  it('六爻乾为世在六，姤世在初，卦辞齐全', () => {
    expect(catalogOk()).toBe(true);
    expect(bookSize()).toBe(64);
    const qian = chartFromLines([7, 7, 7, 7, 7, 7], '甲');
    expect(qian.original.name).toBe('乾');
    expect(qian.mutual.name).toBe('乾');
    expect(qian.lines[5]?.marker).toBe('世');
    const gou = chartFromLines([8, 7, 7, 7, 7, 7], '甲');
    expect(gou.original.name).toBe('姤');
    expect(gou.lines[0]?.marker).toBe('世');
    const timed = castByTime(1990, 5, 15, 10);
    expect(timed.original.name.length).toBeGreaterThan(0);
    expect(timed.lines).toHaveLength(6);
  });

  it('塔罗七十八张且同一种子稳定', () => {
    expect(DECK).toHaveLength(78);
    const a = drawTarot(42, 10).map((item) => `${item.card.id}${item.reversed ? 'r' : ''}`);
    const b = drawTarot(42, 10).map((item) => `${item.card.id}${item.reversed ? 'r' : ''}`);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(10);
  });

  it('太阳星座只看生日', () => {
    expect(sunSign(3, 21).name).toBe('白羊');
    expect(sunSign(7, 23).name).toBe('狮子');
    expect(sunSign(12, 22).name).toBe('摩羯');
    expect(pairSigns('白羊', '狮子').score).toBeGreaterThan(70);
  });
});