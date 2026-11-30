import { ACTIVITIES, chooseDays, dayPage, type ChosenDay } from './almanac.ts';

const BLACK = new Set(['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'].filter((_, i) => i % 2 === 1));

export type ScoredDay = ChosenDay & { score: number; reasons: string[] };

export function scoreDay(page: ChosenDay, term: string): ScoredDay {
  let score = 60;
  const reasons: string[] = [];
  if (page.yi.includes(term)) { score += 18; reasons.push(`宜${term}`); }
  if (page.ji.includes(term)) { score -= 30; reasons.push(`忌${term}`); }
  if (page.tianShenLuck.includes('黄')) { score += 8; reasons.push('黄道'); }
  else { score -= 6; reasons.push('黑道宜慎'); }
  if (BLACK.has(page.zhiXing)) { score -= 4; reasons.push(`建除${page.zhiXing}`); }
  else { score += 4; reasons.push(`建除${page.zhiXing}`); }
  if (page.clash) { score -= 25; reasons.push(`冲生辰${page.chong}`); }
  else reasons.push(`冲${page.chong}，不冲所避`);
  return { ...page, score, reasons };
}

export function pickDays(
  activityId: string,
  start: { year: number; month: number; day: number },
  end: { year: number; month: number; day: number },
  avoidBranch: string | null,
): ScoredDay[] {
  const activity = ACTIVITIES.find((item) => item.id === activityId) ?? ACTIVITIES[0];
  const chosen = chooseDays(activityId, start, end, avoidBranch);
  const extra: ChosenDay[] = [];
  if (!chosen.days.length) {
    const page = dayPage(start.year, start.month, start.day);
    extra.push({ ...page, clash: avoidBranch ? page.chong.includes(avoidBranch) : false });
  }
  return [...chosen.days, ...extra].map((day) => scoreDay(day, activity?.term ?? '嫁娶')).filter((day) => day.score >= 55 && !day.clash).sort((a, b) => b.score - a.score);
}
