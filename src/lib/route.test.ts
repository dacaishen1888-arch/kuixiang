import { describe, expect, it } from 'vitest';
import { readRoute, routeHash } from '../components/nav-data.ts';

describe('分组路由', () => {
  it('把分组地址和旧页签读成同一套路由', () => {
    expect(readRoute('#group/mingli')).toBe('bazi');
    expect(readRoute('/group/qianpai')).toBe('lots');
    expect(readRoute('/group/zhanbu')).toBe('liuyao');
    expect(readRoute('/group/tangwu')).toBe('almanac');
    expect(readRoute('/lenormand')).toBe('tarot');
    expect(readRoute('/bazi')).toBe('bazi');
    expect(readRoute('#bazi')).toBe('bazi');
    expect(readRoute('#zodiac')).toBe('astro');
    expect(readRoute('#nope')).toBe('unknown');
    expect(readRoute('/about')).toBe('about');
    expect(readRoute('/about/')).toBe('about');
    expect(readRoute('/sitemap/')).toBe('sitemap');
    expect(readRoute('/bazi/')).toBe('bazi');
    expect(readRoute('/guide/')).toBe('guide');
    expect(routeHash('group-zhanbu')).toBe('liuyao');
    expect(routeHash('qimen')).toBe('qimen');
  });
});