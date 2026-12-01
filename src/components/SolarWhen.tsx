import type { ReactNode } from 'react';

/** 年、月、日、时、分由子节点填写，避免系统日期控件显示成月/日/年或上午下午。 */
export function SolarWhen({ children }: {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  onChange: (patch: { year?: number; month?: number; day?: number; hour?: number; minute?: number }) => void;
  children: ReactNode;
}) {
  return <div className="solar-when">{children}</div>;
}
