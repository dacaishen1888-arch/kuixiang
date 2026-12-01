import { describe, expect, it } from 'vitest';
import { loadPlaces, placeLatitude, searchPlaces } from './cities.ts';

describe('地名检索', () => {
  it('能按中文、拼音和首字母找到省、市、县，并带经纬度', async () => {
    const places = await loadPlaces();
    expect(places.length).toBeGreaterThan(3000);
    expect(places.some((place) => place.level === '省')).toBe(true);
    expect(places.some((place) => place.level === '市')).toBe(true);
    expect(places.some((place) => place.level === '区县')).toBe(true);
    expect(searchPlaces('海淀')[0]?.name).toBe('海淀区');
    expect(searchPlaces('shanghai')[0]?.name).toBe('上海');
    expect(searchPlaces('hdq').some((place) => place.name === '海淀区')).toBe(true);
    expect(searchPlaces('纽约')[0]?.region).toBe('海外');
    expect(searchPlaces('新加坡')[0]?.longitude).toBeCloseTo(103.82, 1);
    const shanghai = places.find((place) => place.id === '310000');
    expect(shanghai?.longitude).toBeGreaterThan(120);
    expect(shanghai?.latitude).toBeGreaterThan(30);
    expect(placeLatitude('shanghai')).toBeGreaterThan(30);
  });
});
