import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { knownPaths, readRoute } from '../components/nav-data.ts';

describe('未知地址不是 200 外壳', () => {
  const routes = JSON.parse(readFileSync(new URL('../../public/_routes.json', import.meta.url), 'utf8')) as { include: string[] };

  it('只改写已知路径，没有整站回退', () => {
    const mapped = new Set(routes.include);
    expect(mapped.has('/*')).toBe(false);
    for (const path of knownPaths()) {
      expect(mapped.has(path) || (path.startsWith('/group/') && mapped.has('/group/*'))).toBe(true);
      expect(readRoute(path)).not.toBe('unknown');
      expect(readRoute(`${path}/`)).not.toBe('unknown');
    }
    expect(mapped.has('/404')).toBe(false);
    expect(readRoute('/no-such-page')).toBe('unknown');
  });

  it('构建会写出真正的 404 页', () => {
    const script = readFileSync(new URL('../../scripts/prerender-pages.mjs', import.meta.url), 'utf8');
    expect(script).toContain('404.html');
    expect(script).toContain('未找到这一页');
  });
});
