import { describe, expect, it } from 'vitest';
import { chartHouse, lunarYearOf, mingGua, yearFlyingStars } from './fengshui.ts';

describe('风水', () => {
  it('坐子向午为坎宅，东南生气、西南绝命', () => {
    const house = chartHouse('子');
    expect(house.trigram).toBe('坎');
    expect(house.group).toBe('东四');
    expect(house.facing.name).toBe('午');
    expect(house.directions.find((d) => d.trigram === '巽')?.star).toBe('生气');
    expect(house.directions.find((d) => d.trigram === '坤')?.star).toBe('绝命');
    expect(house.directions.find((d) => d.trigram === '离')?.star).toBe('延年');
    expect(house.directions.find((d) => d.trigram === '震')?.star).toBe('天医');
  });

  it('1990 男坎命与坎宅同组，女五数寄艮', () => {
    expect(lunarYearOf(1990, 5, 15)).toBe(1990);
    const male = mingGua(1990, 'male');
    const female = mingGua(1990, 'female');
    expect(male.trigram).toBe('坎');
    expect(male.group).toBe('东四');
    expect(female.number).toBe(5);
    expect(female.trigram).toBe('艮');
    expect(female.hosted).toBe(true);
    expect(female.group).toBe('西四');
    expect(mingGua(2000, 'male').trigram).toBe('离');
  });

  it('流年飞星', () => {
    expect(yearFlyingStars(2024).center).toBe(3);
    expect(yearFlyingStars(2024).centerName).toBe('三碧');
    expect(yearFlyingStars(2020).center).toBe(7);
    expect(yearFlyingStars(2024).byPalace[6]?.name).toBe('四绿');
  });
});
