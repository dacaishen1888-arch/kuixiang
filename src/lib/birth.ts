import { Lunar, Solar } from 'lunar-javascript';
import { addMinutes, trueSolarAdjustmentMinutes, type YmdHm } from './solar-time.ts';

export type Gender = 'male' | 'female';
export type CalendarKind = 'solar' | 'lunar';
export type ZiHour = 'same-day' | 'next-day';

export type BirthInput = {
  calendar: CalendarKind;
  year: number;
  month: number;
  day: number;
  isLeapMonth: boolean;
  hour: number;
  minute: number;
  gender: Gender;
  longitude: number | null;
  useTrueSolar: boolean;
  ziHour: ZiHour;
};

export type ResolvedMoment = {
  /** Civil clock time after a lunar date has been converted to the Gregorian calendar. */
  clock: YmdHm;
  /** Instant used for pillars: clock time, or true solar time when that correction is on. */
  used: YmdHm;
  deltaMinutes: number | null;
};

export function resolveMoment(input: BirthInput): ResolvedMoment {
  let clock: YmdHm = {
    year: input.year,
    month: input.month,
    day: input.day,
    hour: input.hour,
    minute: input.minute,
  };
  if (input.calendar === 'lunar') {
    const month = input.isLeapMonth ? -Math.abs(input.month) : input.month;
    const lunar = Lunar.fromYmdHms(input.year, month, input.day, input.hour, input.minute, 0);
    const solar = lunar.getSolar();
    clock = {
      year: solar.getYear(),
      month: solar.getMonth(),
      day: solar.getDay(),
      hour: solar.getHour(),
      minute: solar.getMinute(),
    };
  }
  if (input.useTrueSolar && input.longitude != null && Number.isFinite(input.longitude)) {
    const delta = trueSolarAdjustmentMinutes(input.longitude, clock.year, clock.month, clock.day);
    return { clock, used: addMinutes(clock, delta), deltaMinutes: Math.round(delta) };
  }
  return { clock, used: clock, deltaMinutes: null };
}

export function solarOf(parts: YmdHm) {
  return Solar.fromYmdHms(parts.year, parts.month, parts.day, parts.hour, parts.minute, 0);
}

export function genderLabel(gender: Gender): string {
  return gender === 'male' ? '男' : '女';
}
