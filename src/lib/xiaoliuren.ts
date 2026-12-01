import { block, type Reading } from './reading.ts';

export const GODS = ['大安', '留连', '速喜', '赤口', '小吉', '空亡'] as const;
export type XiaoGod = (typeof GODS)[number];

const TEXT: Record<XiaoGod, { note: string; act: string }> = {
  大安: { note: '安稳，宜守成与休息。', act: '按原计划做，不另起炉灶。' },
  留连: { note: '事情拖延，宜反复确认。', act: '把期限写下来，不宜当天拍板。' },
  速喜: { note: '来得快，也容易草率。', act: '可以推进，但核对一遍再发出。' },
  赤口: { note: '口舌与争执。', act: '少争辩，文字留底，不宜签长期约。' },
  小吉: { note: '小有所得，宜人情与短途。', act: '做一件小而完整的事。' },
  空亡: { note: '落空，承诺未必落地。', act: '先确认对方是否真答应，不预支结果。' },
};

function step(start: number, count: number): number {
  return (start + count - 1) % 6;
}

/** 大安起正月，顺数月、日、时。子时为一。 */
/** 三个数字从大安顺数，不再把钟点换成时辰。 */
export function castXiaoByNumbers(month: number, day: number, hour: number): { month: XiaoGod; day: XiaoGod; hour: XiaoGod } {
  const m = step(0, Math.max(1, month));
  const d = step(m, Math.max(1, day));
  const h = step(d, Math.max(1, hour));
  return { month: GODS[m] ?? '大安', day: GODS[d] ?? '大安', hour: GODS[h] ?? '大安' };
}

export function castXiao(month: number, day: number, hour: number): { month: XiaoGod; day: XiaoGod; hour: XiaoGod } {
  const shi = hour === 23 ? 1 : Math.floor((hour + 1) / 2) + 1;
  const m = step(0, month);
  const d = step(m, day);
  const h = step(d, shi);
  return { month: GODS[m] ?? '大安', day: GODS[d] ?? '大安', hour: GODS[h] ?? '大安' };
}

export function readXiao(cast: ReturnType<typeof castXiao>): Reading {
  const focus = cast.hour;
  return {
    blocks: [
      block('ke', '三课', [
        `月课${cast.month}，日课${cast.day}，时课${cast.hour}。以时课为落点。`,
        TEXT[focus].note,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：时课落在${focus}，所以当下按这一课，不按月课改结论。怎么做：${TEXT[focus].act}`,
        '月课看起势，日课看过程，时课看当下这一步。',
      ]),
    ],
  };
}
