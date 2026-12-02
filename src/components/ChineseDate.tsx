import { isoDate, parseIsoDate } from '../lib/viewport.ts';

export function ChineseDateField({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const parsed = parseIsoDate(value) ?? { year: 2000, month: 1, day: 1 };
  function commit(part: { year?: number; month?: number; day?: number }) {
    const next = {
      year: part.year ?? parsed.year,
      month: part.month ?? parsed.month,
      day: part.day ?? parsed.day,
    };
    if (!Number.isFinite(next.year) || next.month < 1 || next.month > 12 || next.day < 1 || next.day > 31) return;
    onChange(isoDate(next.year, next.month, next.day));
  }
  return (
    <fieldset className="ymd">
      <span className="ymd-name">{label}</span>
      <label className="field">年
        <input type="number" inputMode="numeric" value={parsed.year} onChange={(event) => commit({ year: Number(event.target.value) })} />
      </label>
      <label className="field">月
        <input type="number" inputMode="numeric" min={1} max={12} value={parsed.month} onChange={(event) => commit({ month: Number(event.target.value) })} />
      </label>
      <label className="field">日
        <input type="number" inputMode="numeric" min={1} max={31} value={parsed.day} onChange={(event) => commit({ day: Number(event.target.value) })} />
      </label>
    </fieldset>
  );
}
