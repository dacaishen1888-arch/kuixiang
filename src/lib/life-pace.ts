const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const MONTH = '寅卯辰巳午未申酉戌亥子丑';

/** 寅起生月，再从该宫逆数到生时（子时为零）。干支合看，不把时辰截开。 */
export function lifePalaceBranch(monthZhi: string, hourZhi: string): string {
  const month = MONTH.indexOf(monthZhi);
  const hour = ZHI.indexOf(hourZhi);
  if (month < 0 || hour < 0) return '';
  return MONTH[(month - hour + 12) % 12] ?? '';
}

/** 小限从命宫起一岁。男顺女逆，一年一支。 */
export function minorLimit(life: string, age: number, gender: 'male' | 'female'): string {
  const index = ZHI.indexOf(life);
  if (index < 0 || age < 1) return '';
  const step = (age - 1) % 12;
  const dir = gender === 'male' ? 1 : -1;
  return ZHI[(index + dir * step + 120) % 12] ?? '';
}
