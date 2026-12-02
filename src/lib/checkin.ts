import { shanghaiDate } from './account-model.ts';

const KEY = 'kuixiang-checkin-days';

export function todayKey(now = Date.now()): string {
  return shanghaiDate(now);
}

export function readCheckinDays(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberCheckin(day: string) {
  const days = new Set(readCheckinDays());
  days.add(day);
  localStorage.setItem(KEY, JSON.stringify([...days]));
  window.dispatchEvent(new CustomEvent('kuixiang-checkin'));
}

export function checkedToday(now = Date.now()): boolean {
  return readCheckinDays().includes(todayKey(now));
}
