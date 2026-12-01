import { shanghaiDate } from './account-model.ts';

export type AllowanceKind = 'dream' | 'lot' | 'tarot';

export type AllowanceBag = {
  get(key: string): string | null;
  set(key: string, value: string): void;
};

const KEY = 'kuixiang.allowance.v1';

function browserBag(): AllowanceBag {
  return {
    get: (key) => localStorage.getItem(key),
    set: (key, value) => localStorage.setItem(key, value),
  };
}

function read(bag: AllowanceBag): Partial<Record<AllowanceKind, string>> {
  try {
    const parsed = JSON.parse(bag.get(KEY) ?? '{}') as Partial<Record<AllowanceKind, string>>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function allowanceFree(kind: AllowanceKind, now: number, bag: AllowanceBag = browserBag()): boolean {
  return read(bag)[kind] !== shanghaiDate(now);
}

/** 只有显式确认才调用。同一天第二次返回 false，不重复消耗。 */
export function consumeAllowance(kind: AllowanceKind, now: number, bag: AllowanceBag = browserBag()): boolean {
  const data = read(bag);
  const day = shanghaiDate(now);
  if (data[kind] === day) return false;
  data[kind] = day;
  bag.set(KEY, JSON.stringify(data));
  return true;
}
