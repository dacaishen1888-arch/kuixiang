import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { knownPaths, readRoute } from '../components/nav-data.ts';

describe('未知地址不是 200 外壳', () => {
  const redirects = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8');

  it('只改写已知路径，没有整站回退', () => {
    expect(redirects).not.toMatch(/^\s*\*/m);
    const lines = redirects.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
    const mapped = new Map(lines.map((line) => {
      const [path, target, status] = line.split(/\s+/);
      return [path, { target, status }];
    }));
    for (const path of knownPaths()) {
      expect(mapped.get(path)).toEqual({ target: '/index.html', status: '200' });
      expect(mapped.get(`${path}/`)).toEqual({ target: '/index.html', status: '200' });
      expect(readRoute(path)).not.toBe('unknown');
      expect(readRoute(`${path}/`)).not.toBe('unknown');
    }
    expect(mapped.has('/404')).toBe(false);
    expect(mapped.has('/*')).toBe(false);
    expect(readRoute('/no-such-page')).toBe('unknown');
  });

  it('构建会写出真正的 404 页', () => {
    const script = readFileSync(new URL('../../scripts/prerender-pages.mjs', import.meta.url), 'utf8');
    expect(script).toContain('404.html');
    expect(script).toContain('未找到这一页');
  });
});
