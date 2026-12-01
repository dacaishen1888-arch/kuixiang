import type { BirthInput } from './birth.ts';

export type Profile = BirthInput & {
  id: string;
  name: string;
  surname: string;
  cityId: string | null;
  note: string;
};

export const SAMPLE_PROFILE: Profile = {
  id: 'sample-1990',
  name: '示例',
  surname: '李',
  gender: 'male',
  calendar: 'solar',
  year: 1990,
  month: 5,
  day: 15,
  isLeapMonth: false,
  hour: 10,
  minute: 30,
  cityId: 'shanghai',
  longitude: 121.47,
  useTrueSolar: false,
  ziHour: 'same-day',
  note: '校验用例。钟表时 1990-05-15 10:30，上海，未开真太阳时。',
};

export function profileProblems(value: Pick<Profile, 'year' | 'month' | 'day' | 'hour' | 'minute'>): string[] {
  const problems: string[] = [];
  if (!Number.isFinite(value.year) || value.year < 1 || value.year > 2100) problems.push('年份需在 1–2100');
  if (!Number.isFinite(value.month) || value.month < 1 || value.month > 12) problems.push('月份需在 1–12');
  if (!Number.isFinite(value.day) || value.day < 1 || value.day > 30) problems.push('日期需在 1–30');
  if (!Number.isFinite(value.hour) || value.hour < 0 || value.hour > 23) problems.push('时辰需在 0–23');
  if (!Number.isFinite(value.minute) || value.minute < 0 || value.minute > 59) problems.push('分钟需在 0–59');
  return problems;
}

export function profileToBirth(profile: Profile): BirthInput {
  return {
    calendar: profile.calendar,
    year: profile.year,
    month: profile.month,
    day: profile.day,
    isLeapMonth: profile.isLeapMonth,
    hour: profile.hour,
    minute: profile.minute,
    gender: profile.gender,
    longitude: profile.longitude,
    useTrueSolar: profile.useTrueSolar,
    ziHour: profile.ziHour,
  };
}

export function normalizeProfile(input: Partial<Profile>): Profile {
  const merged = { ...SAMPLE_PROFILE, ...input };
  return {
    ...merged,
    id: merged.id || crypto.randomUUID(),
    name: merged.name || '未命名',
    surname: merged.surname ?? '',
    note: merged.note ?? '',
    cityId: merged.cityId ?? null,
    longitude: merged.longitude ?? null,
    isLeapMonth: Boolean(merged.isLeapMonth),
    useTrueSolar: Boolean(merged.useTrueSolar),
  };
}
