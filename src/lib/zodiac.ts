export type Sign = {
  name: string;
  element: '火' | '土' | '风' | '水';
  mode: '本位' | '固定' | '变动';
  traits: string;
};

const ORDER = ['摩羯', '水瓶', '双鱼', '白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手'] as const;

export const SIGNS: Sign[] = [
  { name: '白羊', element: '火', mode: '本位', traits: '起手快，适合开新事，收尾要有人提醒。' },
  { name: '金牛', element: '土', mode: '固定', traits: '重感觉和积蓄，改变宜慢，承诺宜少而真。' },
  { name: '双子', element: '风', mode: '变动', traits: '消息灵，兴趣多，一件事说到做到才算数。' },
  { name: '巨蟹', element: '水', mode: '本位', traits: '顾家，情绪先于道理，边界说清反而更亲。' },
  { name: '狮子', element: '火', mode: '固定', traits: '需要被看见，慷慨，舞台下也要留休息。' },
  { name: '处女', element: '土', mode: '变动', traits: '善整理，标准高，完成比完美更重要。' },
  { name: '天秤', element: '风', mode: '本位', traits: '求平衡，适合协调，自己的选择别总往后放。' },
  { name: '天蝎', element: '水', mode: '固定', traits: '看得深，信任慢，秘密宜少分享。' },
  { name: '射手', element: '火', mode: '变动', traits: '爱远方和道理，出发前把回程也算上。' },
  { name: '摩羯', element: '土', mode: '本位', traits: '能扛事，步子稳，成就来自长期而不是一阵。' },
  { name: '水瓶', element: '风', mode: '固定', traits: '想法独立，合群方式不同，友谊重精神。' },
  { name: '双鱼', element: '水', mode: '变动', traits: '感受细，想象力足，大事需要写在纸上。' },
];

const STARTS: [number, number, string][] = [
  [1, 20, '水瓶'], [2, 19, '双鱼'], [3, 21, '白羊'], [4, 20, '金牛'],
  [5, 21, '双子'], [6, 22, '巨蟹'], [7, 23, '狮子'], [8, 23, '处女'],
  [9, 23, '天秤'], [10, 24, '天蝎'], [11, 23, '射手'], [12, 22, '摩羯'],
];

export function sunSign(month: number, day: number): Sign {
  let name = '摩羯';
  for (const [m, d, sign] of STARTS) {
    if (month > m || (month === m && day >= d)) name = sign;
  }
  if (month === 1 && day < 20) name = '摩羯';
  return SIGNS.find((item) => item.name === name) ?? SIGNS[9];
}

export function pairSigns(a: string, b: string): { score: number; text: string } {
  const left = SIGNS.find((item) => item.name === a);
  const right = SIGNS.find((item) => item.name === b);
  if (!left || !right) return { score: 0, text: '星座未能识别' };
  if (left.element === right.element) return { score: 82, text: '同元素，节奏接近，注意别一起钻牛角尖。' };
  const friend = (left.element === '火' && right.element === '风') || (left.element === '风' && right.element === '火')
    || (left.element === '土' && right.element === '水') || (left.element === '水' && right.element === '土');
  if (friend) return { score: 86, text: '元素相辅，一个推动，一个稳住或接通。' };
  return { score: 68, text: '元素不同，需要把期待说具体，不能只靠感觉。' };
}

export const SIGN_ORDER = ORDER;
