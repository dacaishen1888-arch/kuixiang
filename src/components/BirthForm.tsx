import { CITIES } from '../lib/cities.ts';
import type { Profile } from '../lib/profile.ts';

export function BirthForm({ value, onChange }: { value: Profile; onChange: (patch: Partial<Profile>) => void }) {
  return (
    <div className="form-grid">
      <label className="field">
        称呼
        <input value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      <label className="field">
        姓氏
        <input value={value.surname} maxLength={2} onChange={(e) => onChange({ surname: e.target.value.trim() })} />
      </label>
      <label className="field">
        历法
        <select value={value.calendar} onChange={(e) => onChange({ calendar: e.target.value as Profile['calendar'] })}>
          <option value="solar">公历</option>
          <option value="lunar">农历</option>
        </select>
      </label>
      <label className="field">
        性别
        <select value={value.gender} onChange={(e) => onChange({ gender: e.target.value as Profile['gender'] })}>
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
      </label>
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
      <label className="field check wide">
        <input
          type="checkbox"
          checked={value.isLeapMonth}
          disabled={value.calendar !== 'lunar'}
          onChange={(e) => onChange({ isLeapMonth: e.target.checked })}
        />
        闰月（只在农历下生效）
      </label>
      <label className="field wide">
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
      <label className="field check">
        <input
          type="checkbox"
          checked={value.useTrueSolar}
          disabled={value.longitude == null}
          onChange={(e) => onChange({ useTrueSolar: e.target.checked })}
        />
        真太阳时
      </label>
      <label className="field wide">
        夜子时（23:00–23:59）
        <select value={value.ziHour} onChange={(e) => onChange({ ziHour: e.target.value as Profile['ziHour'] })}>
          <option value="same-day">日柱算当天（默认）</option>
          <option value="next-day">日柱算次日</option>
        </select>
      </label>
      <label className="field wide">
        备注
        <textarea value={value.note} onChange={(e) => onChange({ note: e.target.value })} />
      </label>
    </div>
  );
}
