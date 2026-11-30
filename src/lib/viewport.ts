import { useEffect } from 'react';

export const NARROW = '(max-width: 768px)';

export function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function isoTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseIsoTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function isNarrow(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(NARROW).matches;
}

export function scrollToResult() {
  if (!isNarrow()) return;
  document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function markChartScroll() {
  sessionStorage.setItem('kx-scroll', '1');
}

export function useChartScroll() {
  useEffect(() => {
    if (sessionStorage.getItem('kx-scroll') !== '1') return;
    sessionStorage.removeItem('kx-scroll');
    const id = window.setTimeout(scrollToResult, 80);
    return () => window.clearTimeout(id);
  }, []);
}
