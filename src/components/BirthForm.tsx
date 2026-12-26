import type { ReactNode } from 'react';
import { profileProblems, type Profile } from '../lib/profile.ts';
import { CityField } from './CityField.tsx';
import { scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from './SolarWhen.tsx';

export function BirthForm({ value, onChange, children, variant }: { value: Profile; onChange: (patch: Partial<Profile>) => void; children?: ReactNode; variant?: 'mock' }) {
  const problems = problemsOf(value);
  if (variant === 'mock') {
    return (
      <div>
        <div className="g2" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr' }}>
          <div className="f"><label>姓名</label><div className="in"><input value={value.name} onChange={(e) => onChange({ name: e.target.value })} /></div></div>
          <div className="f"><label>姓</label><div className="in"><input value={value.surname} maxLength={2} onChange={(e) => onChange({ surname: e.target.value.trim() })} /></div></div>
          <div className="f"><label>性别</label><div className="seg" role="radiogroup" aria-label="性别">
            <button type="button" className={value.gender === 'male' ? 'on' : ''} onClick={() => onChange({ gender: 'male' })}>男</button>
            <button type="button" className={value.gender === 'female' ? 'on' : ''} onClick={() => onChange({ gender: 'female' })}>女</button>
          </div></div>
          <div className="f"><label>历法</label><div className="seg" role="radiogroup" aria-label="历法">
            <button type="button" className={value.calendar === 'solar' ? 'on' : ''} onClick={() => onChange({ calendar: 'solar' })}>公历</button>
            <button type="button" className={value.calendar === 'lunar' ? 'on' : ''} onClick={() => onChange({ calendar: 'lunar' })}>农历</button>
          </div></div>
        </div>
        <div className="frow" style={{ marginTop: 16 }}>
          <div className="f"><label>年</label><div className="in"><input type="number" value={value.year} onChange={(e) => onChange({ year: Number(e.target.value) })} /><span className="u">年</span></div></div>
          <div className="f"><label>月</label><div className="in"><input type="number" min={1} max={12} value={value.month} onChange={(e) => onChange({ month: Number(e.target.value) })} /><span className="u">月</span></div></div>
          <div className="f"><label>日</label><div className="in"><input type="number" min={1} max={30} value={value.day} onChange={(e) => onChange({ day: Number(e.target.value) })} /><span className="u">日</span></div></div>
          <div className="f"><label>时</label><div className="in"><input type="number" min={0} max={23} value={value.hour} onChange={(e) => onChange({ hour: Number(e.target.value) })} /><span className="u">时</span></div></div>
          <div className="f"><label>分</label><div className="in"><input type="number" min={0} max={59} value={value.minute} onChange={(e) => onChange({ minute: Number(e.target.value) })} /><span className="u">分</span></div></div>
        </div>
        <div className="frow" style={{ marginTop: 16 }}>
          <div className="f" style={{ flex: 2 }}><label>出生地</label><div className="in"><CityField cityId={value.cityId} onPick={(place) => onChange(place ? { cityId: place.id, longitude: place.longitude } : { cityId: null })} /></div></div>
          <div className="f"><label>经度 °E</label><div className="in"><input type="number" step="0.01" value={value.longitude ?? ''} onChange={(e) => onChange({ longitude: e.target.value === '' ? null : Number(e.target.value), cityId: value.cityId && value.cityId !== 'custom' ? 'custom' : value.cityId })} /><span className="u">°E</span></div></div>
          <div className="f"><label>夜子时</label><div className="in sel"><select value={value.ziHour} onChange={(e) => onChange({ ziHour: e.target.value as Profile['ziHour'] })}>
            <option value="same-day">日柱算当天</option>
            <option value="next-day">日柱算次日</option>
          </select></div></div>
        </div>
        {children}
        <div style={{ display: 'flex', gap: 32, marginTop: 20, flexWrap: 'wrap' }}>
          <label className="ck"><input type="checkbox" checked={value.isLeapMonth} disabled={value.calendar !== 'lunar'} onChange={(e) => onChange({ isLeapMonth: e.target.checked })} /><span>闰月</span></label>
          <label className="ck"><input type="checkbox" checked={value.useTrueSolar} disabled={value.longitude == null} onChange={(e) => onChange({ useTrueSolar: e.target.checked })} /><span>真太阳时</span></label>
        </div>
        {problems.length > 0 && <p className="field-error">{problems.join('；')}</p>}
        <button type="button" className="btn mobile-only" onClick={scrollToResult}>查看盘面</button>
      </div>
    );
  }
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
      <div className="field">
        性别
        <div className="mx-seg" role="radiogroup" aria-label="性别">
          <button type="button" className={value.gender === 'male' ? 'on' : ''} onClick={() => onChange({ gender: 'male' })}>男</button>
          <button type="button" className={value.gender === 'female' ? 'on' : ''} onClick={() => onChange({ gender: 'female' })}>女</button>
        </div>
      </div>
      <div className="field">
        历法
        <div className="mx-seg" role="radiogroup" aria-label="历法">
          <button type="button" className={value.calendar === 'solar' ? 'on' : ''} onClick={() => onChange({ calendar: 'solar' })}>公历</button>
          <button type="button" className={value.calendar === 'lunar' ? 'on' : ''} onClick={() => onChange({ calendar: 'lunar' })}>农历</button>
        </div>
      </div>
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
        <CityField
          cityId={value.cityId}
          onPick={(place) => onChange(place
            ? { cityId: place.id, longitude: place.longitude }
            : { cityId: null })}
        />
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
        <span>真太阳时</span>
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
  return profileProblems(value);
}
