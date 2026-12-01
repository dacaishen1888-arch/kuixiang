import type { BaziChart } from './bazi.ts';
import { tenGod } from './read-bazi.ts';
import { isChong, isHalfSanhe } from './relations.ts';

const ZHI = '寅卯辰巳午未申酉戌亥子丑';

export type Candle = {
  year: number;
  ganZhi: string;
  open: number;
  close: number;
  high: number;
  low: number;
  reason: string;
  remedy: string;
};

function clamp(n: number): number {
  return Math.max(8, Math.min(92, Math.round(n)));
}

function stemScore(day: string, gan: string): number {
  const god = tenGod(day, gan);
  if ('正印偏印食神'.includes(god)) return 18;
  if ('正官正财'.includes(god)) return 10;
  if ('比肩劫财'.includes(god)) return -8;
  if ('七杀伤官偏财'.includes(god)) return -4;
  return 0;
}

function branchScore(dayZhi: string, zhi: string): number {
  if (isHalfSanhe(dayZhi, zhi)) return 12;
  if (isChong(dayZhi, zhi)) return -14;
  if (dayZhi === zhi) return 4;
  return 0;
}

/** 年初看天干，年末看干支合参，最好最差流月只看地支与日支。规则写在 reason 里。 */
export function candlesOf(chart: BaziChart): Candle[] {
  const day = chart.pillars[2]?.gan ?? '甲';
  const dayZhi = chart.pillars[2]?.zhi ?? '子';
  const rows: Candle[] = [];
  for (const yun of chart.daYun) {
    for (const flow of yun.liuNian) {
      if (!flow.ganZhi) continue;
      const gan = flow.ganZhi[0] ?? '';
      const zhi = flow.ganZhi[1] ?? '';
      const ss = stemScore(day, gan);
      const bs = branchScore(dayZhi, zhi);
      const months = [...ZHI].map((item) => branchScore(dayZhi, item));
      const best = Math.max(...months);
      const worst = Math.min(...months);
      const open = clamp(58 + ss);
      const close = clamp(58 + (ss + bs) / 2);
      const god = tenGod(day, gan);
      rows.push({
        year: flow.year,
        ganZhi: flow.ganZhi,
        open,
        close,
        high: clamp(Math.max(open, close) + Math.max(best, 0) / 3),
        low: clamp(Math.min(open, close) + Math.min(worst, 0) / 3),
        reason: `${flow.year} ${flow.ganZhi}。天干对日主为${god || '未定'}，记 ${ss}。日支与流支${isHalfSanhe(dayZhi, zhi) ? '半合' : isChong(dayZhi, zhi) ? '相冲' : '平常'}，记 ${bs}。干支合看，不把天干和地支拆成两年。`,
        remedy: `为什么：天干${god || '未定'}记 ${ss}，地支记 ${bs}。怎么做：${ss + bs >= 8 ? '把一件已经开始的事做完' : '少做不能反悔的决定，账分开，合同留退路'}。`,
      });
    }
  }
  return rows;
}
