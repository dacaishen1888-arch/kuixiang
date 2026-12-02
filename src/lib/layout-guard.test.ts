import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('版面约束', () => {
  const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

  it('输入栏不吸附，首页也不被撑成整屏', () => {
    expect(css).toContain('position: static !important');
    expect(css).not.toContain('min-height: calc(100vh - 76px)');
    expect(css).not.toContain('min-height: calc(100vh - 128px)');
    expect(css).not.toMatch(/\.workbench[^{]*\{[^}]*position:\s*sticky/);
    const solar = readFileSync(new URL('../components/SolarWhen.tsx', import.meta.url), 'utf8');
    const almanac = readFileSync(new URL('../pages/AlmanacPage.tsx', import.meta.url), 'utf8');
    expect(solar).not.toContain('type="date"');
    expect(solar).not.toContain('type="time"');
    expect(almanac).not.toContain('type="date"');
  });

  it('五行色彼此不同，并且和强调色分开', () => {
    const root = /:root\s*\{([^}]+)\}/.exec(css)?.[1] ?? '';
    const pick = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(root)?.[1]?.trim();
    const colors = ['wood', 'fire', 'earth', 'metal', 'water', 'accent', 'gold'].map(pick);
    expect(colors.every(Boolean)).toBe(true);
    expect(new Set(colors).size).toBe(colors.length);
  });
});