import { describe, expect, it } from 'vitest';
import { allowanceFree, consumeAllowance, type AllowanceBag } from './allowance.ts';

function bag(): AllowanceBag {
  const data = new Map<string, string>();
  return { get: (key) => data.get(key) ?? null, set: (key, value) => { data.set(key, value); } };
}

describe('每日免费次数', () => {
  it('只有确认才会消耗，同一天不能再用第二次', () => {
    const store = bag();
    const now = Date.parse('2026-05-02T04:00:00Z');
    expect(allowanceFree('dream', now, store)).toBe(true);
    expect(consumeAllowance('dream', now, store)).toBe(true);
    expect(consumeAllowance('dream', now, store)).toBe(false);
    expect(allowanceFree('lot', now, store)).toBe(true);
    expect(consumeAllowance('dream', now + 24 * 60 * 60 * 1000, store)).toBe(true);
  });
});
