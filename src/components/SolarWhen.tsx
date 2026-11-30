import type { ReactNode } from 'react';
import { isoDate, isoTime, parseIsoDate, parseIsoTime, scrollToResult } from '../lib/viewport.ts';

export function SolarWhen({
  year,
  month,
  day,
  hour,
  minute,
  onChange,
  children,
}: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  onChange: (patch: { year?: number; month?: number; day?: number; hour?: number; minute?: number }) => void;
  children: ReactNode;
}) {
  return (
    <div className="solar-when">
      <div className="mobile-when">
        <label className="field">
          日期
          <input
            type="date"
            value={isoDate(year, month, day)}
            onChange={(event) => {
              const next = parseIsoDate(event.target.value);
              if (next) onChange(next);
            }}
            onBlur={() => scrollToResult()}
          />
        </label>
        <label className="field">
          时间
          <input
            type="time"
            value={isoTime(hour, minute)}
            onChange={(event) => {
              const next = parseIsoTime(event.target.value);
              if (next) onChange(next);
            }}
            onBlur={() => scrollToResult()}
          />
        </label>
      </div>
      <div className="desktop-when">{children}</div>
    </div>
  );
}
