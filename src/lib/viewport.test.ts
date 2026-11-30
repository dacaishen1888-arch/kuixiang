import { describe, expect, it } from 'vitest';
import { isoDate, isoTime, parseIsoDate, parseIsoTime } from './viewport.ts';

describe('手机日期时间', () => {
  it('写成系统日期和时间控件能读的格式', () => {
    expect(isoDate(1990, 5, 15)).toBe('1990-05-15');
    expect(isoTime(10, 30)).toBe('10:30');
    expect(parseIsoDate('1990-05-15')).toEqual({ year: 1990, month: 5, day: 15 });
    expect(parseIsoTime('10:30')).toEqual({ hour: 10, minute: 30 });
    expect(parseIsoDate('1990-13-01')).toBeNull();
    expect(parseIsoTime('24:00')).toBeNull();
  });
});
