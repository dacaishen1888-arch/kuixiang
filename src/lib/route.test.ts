import { describe, expect, it } from 'vitest';
import { readRoute, routeHash } from '../components/nav-data.ts';

describe('分组路由', () => {
  it('把分组地址和旧页签读成同一套路由', () => {
    expect(readRoute('#group/mingli')).toBe('bazi');
    expect(readRoute('/bazi')).toBe('bazi');
    expect(readRoute('/bazi/')).toBe('bazi');
    expect(readRoute('/group/mingli/')).toBe('bazi');
    expect(readRoute('/group/zhanbu')).toBe('liuyao');
    expect(readRoute('/group/qianpai')).toBe('lots');
    expect(readRoute('/qianpai/')).toBe('lots');
    expect(readRoute('/lenormand')).toBe('tarot');
    expect(readRoute('/about/')).toBe('about');
    expect(readRoute('/sitemap/')).toBe('sitemap');
    expect(readRoute('#bazi')).toBe('bazi');
    expect(readRoute('#zodiac')).toBe('astro');
    expect(readRoute('#nope')).toBe('unknown');
    expect(readRoute('/about')).toBe('about');
    expect(routeHash('group-zhanbu')).toBe('group/zhanbu');
    expect(routeHash('qimen')).toBe('qimen');
  });
});