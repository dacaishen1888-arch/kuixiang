import type { ReactNode } from 'react';
import { CITIES } from '../lib/cities.ts';
import type { Profile } from '../lib/profile.ts';
import { scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from './SolarWhen.tsx';

export function BirthForm({ value, onChange, children }: { value: Profile; onChange: (patch: Partial<Profile>) => void; children?: ReactNode }) {
  const problems = problemsOf(value);
  return (
    <div className="birthbar">
      <label className="field span-2">
        姓名
        <input value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <label className="field">
        姓
        <input value={value.surname} maxLength={2} onChange={(e) => onChange({ surname: e.target.value.trim() })} />
      </label>
      <label className="field">
        性别
        <select value={value.gender} onChange={(e) => onChange({ gender: e.target.value as Profile['gender'] })}>
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
      </label>
      <label className="field">
        历法
        <select value={value.calendar} onChange={(e) => onChange({ calendar: e.target.value as Profile['calendar'] })}>
          <option value="solar">公历</option>
          <option value="lunar">农历</option>
        </select>
      </label>
      {value.calendar === 'solar' ? (
        <SolarWhen
          year={value.year}
          month={value.month}
          day={value.day}
          hour={value.hour}
          minute={value.minute}
          onChange={onChange}
        >
          <DateParts value={value} onChange={onChange} />
        </SolarWhen>
      ) : (
        <DateParts value={value} onChange={onChange} />
      )}
      <label className="field span-2">
        出生地
        <select
          value={value.cityId ?? ''}
          onChange={(e) => {
            const cityId = e.target.value || null;
            const city = CITIES.find((item) => item.id === cityId);
            onChange({ cityId, longitude: city ? city.longitude : value.longitude });
          }}
        >
          <option value="">不使用城市</option>
          {CITIES.map((city) => (
            <option key={city.id} value={city.id}>{city.region} · {city.name}</option>
          ))}
          <option value="custom">自定义经度</option>
        </select>
      </label>
      <label className="field">
        经度 °E
        <input
          type="number"
          step="0.01"
          value={value.longitude ?? ''}
          onChange={(e) => onChange({
            longitude: e.target.value === '' ? null : Number(e.target.value),
            cityId: value.cityId && value.cityId !== 'custom' ? 'custom' : value.cityId,
          })}
        />
      </label>
      <label className="field span-2">
        夜子时
        <select value={value.ziHour} onChange={(e) => onChange({ ziHour: e.target.value as Profile['ziHour'] })}>
          <option value="same-day">日柱算当天</option>
          <option value="next-day">日柱算次日</option>
        </select>
      </label>
      {children}
      <label className="check span-2">
        <input
          type="checkbox"
          checked={value.isLeapMonth}
          disabled={value.calendar !== 'lunar'}
          onChange={(e) => onChange({ isLeapMonth: e.target.checked })}
        />
        <span>闰月</span>
      </label>
      <label className="check span-2">
        <input
          type="checkbox"
          checked={value.useTrueSolar}
          disabled={value.longitude == null}
          onChange={(e) => onChange({ useTrueSolar: e.target.checked })}
        />
        <span title="按出生地经度把北京时间改成真太阳时。只有靠近时辰交界，四柱才会变。">真太阳时</span>
      </label>
      {problems.length > 0 && <p className="field-error">{problems.join('；')}</p>}
      <button type="button" className="btn mobile-only" onClick={scrollToResult}>查看盘面</button>
    </div>
  );
}

function DateParts({ value, onChange }: { value: Profile; onChange: (patch: Partial<Profile>) => void }) {
  return (
    <>
      <label className="field">
        年
        <input type="number" value={value.year} onChange={(e) => onChange({ year: Number(e.target.value) })} />
      </label>
      <label className="field">
        月
        <input type="number" min={1} max={12} value={value.month} onChange={(e) => onChange({ month: Number(e.target.value) })} />
      </label>
      <label className="field">
        日
        <input type="number" min={1} max={30} value={value.day} onChange={(e) => onChange({ day: Number(e.target.value) })} />
      </label>
      <label className="field">
        时
        <input type="number" min={0} max={23} value={value.hour} onChange={(e) => onChange({ hour: Number(e.target.value) })} />
      </label>
      <label className="field">
        分
        <input type="number" min={0} max={59} value={value.minute} onChange={(e) => onChange({ minute: Number(e.target.value) })} />
      </label>
    </>
  );
}

function problemsOf(value: Profile): string[] {
  const problems: string[] = [];
  if (!Number.isFinite(value.year) || value.year < 1 || value.year > 2100) problems.push('年份需在 1–2100');
  if (!Number.isFinite(value.month) || value.month < 1 || value.month > 12) problems.push('月份需在 1–12');
  if (!Number.isFinite(value.day) || value.day < 1 || value.day > 30) problems.push('日期需在 1–30');
  if (!Number.isFinite(value.hour) || value.hour < 0 || value.hour > 23) problems.push('时辰需在 0–23');
  if (!Number.isFinite(value.minute) || value.minute < 0 || value.minute > 59) problems.push('分钟需在 0–59');
  return problems;
}
