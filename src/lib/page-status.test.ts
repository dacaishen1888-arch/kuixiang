import { describe, expect, it } from 'vitest';
import { classifyPath } from './page-status.ts';

const info = ['about', 'contact', 'faq', 'guide', 'sitemap', 'terms', 'privacy', 'method'];
const spa = ['lots', 'bazi', 'destiny', 'lantern', 'quiet', 'tarot', 'astro', 'palm', 'shushu', 'records', 'account', 'barrel-demo', 'xiangwei'];

describe('页面状态', () => {
  it('已知工具页用 200 外壳', () => {
    for (const id of spa) {
      expect(classifyPath(`/${id}`)).toEqual({ action: 'spa' });
      expect(classifyPath(`/${id}/`)).toEqual({ action: 'spa' });
    }
  });

  it('说明页交给已经预渲染的文件', () => {
    for (const id of info) {
      expect(classifyPath(`/${id}`)).toEqual({ action: 'next' });
      expect(classifyPath(`/${id}/`)).toEqual({ action: 'next' });
    }
  });

  it('旧地址转到现在的路径', () => {
    expect(classifyPath('/pray')).toEqual({ action: 'redirect', to: '/lantern', status: 302 });
    expect(classifyPath('/pray/')).toEqual({ action: 'redirect', to: '/lantern', status: 302 });
    expect(classifyPath('/zodiac')).toEqual({ action: 'redirect', to: '/astro', status: 302 });
    expect(classifyPath('/lenormand/')).toEqual({ action: 'redirect', to: '/tarot', status: 302 });
    expect(classifyPath('/qianpai')).toEqual({ action: 'redirect', to: '/lots', status: 302 });
    expect(classifyPath('/zen')).toEqual({ action: 'redirect', to: '/quiet', status: 302 });
    expect(classifyPath('/group/mingli')).toEqual({ action: 'redirect', to: '/bazi', status: 302 });
    expect(classifyPath('/group/zhanbu/')).toEqual({ action: 'redirect', to: '/liuyao', status: 302 });
    expect(classifyPath('/group/qianpai')).toEqual({ action: 'redirect', to: '/lots', status: 302 });
    expect(classifyPath('/group/tangwu')).toEqual({ action: 'redirect', to: '/almanac', status: 302 });
  });

  it('未知地址保持 404', () => {
    expect(classifyPath('/no-such-page')).toEqual({ action: 'next' });
    expect(classifyPath('/api/session')).toEqual({ action: 'next' });
    expect(classifyPath('/assets/app.js')).toEqual({ action: 'next' });
  });
});
