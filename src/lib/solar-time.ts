export type YmdHm = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function dayOfYear(year: number, month: number, day: number): number {
  const utc = Date.UTC(year, month - 1, day);
  const start = Date.UTC(year, 0, 1);
  return Math.floor((utc - start) / 86400000) + 1;
}

/** NOAA approximation of the equation of time, in minutes. Accurate to about a minute. */
export function equationOfTimeMinutes(year: number, month: number, day: number): number {
  const gamma = (2 * Math.PI / 365) * (dayOfYear(year, month, day) - 1);
  return (
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma))
  );
}

/** Minutes to add to civil time (default meridian 120°E, 北京时间) to reach mean-corrected apparent solar time. */
export function trueSolarAdjustmentMinutes(
  longitude: number,
  year: number,
  month: number,
  day: number,
  standardMeridian = 120,
): number {
  return (longitude - standardMeridian) * 4 + equationOfTimeMinutes(year, month, day);
}

export function addMinutes(parts: YmdHm, deltaMinutes: number): YmdHm {
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute));
  dt.setUTCMinutes(dt.getUTCMinutes() + Math.round(deltaMinutes));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    hour: dt.getUTCHours(),
    minute: dt.getUTCMinutes(),
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatYmdHm(parts: YmdHm): string {
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}`;
}
