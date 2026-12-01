import { block, type Reading } from './reading.ts';

export const LENO: { name: string; text: string }[] = [
  { name: '骑手', text: '消息、来人、很快会有动静。' },
  { name: '三叶草', text: '小机会，也是小烦扰，不宜放大。' },
  { name: '船', text: '远行、贸易、事情离开原地。' },
  { name: '房子', text: '家宅、稳定、可以长期停留的地方。' },
  { name: '树', text: '健康与时间，宜慢慢养，不宜催熟。' },
  { name: '云', text: '不清楚，先别下结论。' },
  { name: '蛇', text: '弯曲、复杂的人或手续。' },
  { name: '棺材', text: '一段结束，宜收，不宜再追加。' },
  { name: '花束', text: '礼物、礼貌、让人高兴的表面。' },
  { name: '镰刀', text: '突然的切断，宜决断也宜防伤。' },
  { name: '鞭子', text: '反复、争论、身体的劳累。' },
  { name: '鸟', text: '谈话、一对、短讯。' },
  { name: '孩子', text: '新的、小的、尚未定型。' },
  { name: '狐狸', text: '职场、机巧、要看动机。' },
  { name: '熊', text: '资源、管理者、力量足但慢。' },
  { name: '星', text: '方向、希望、夜里想清楚的事。' },
  { name: '鹳', text: '搬迁、变化、位置要换。' },
  { name: '狗', text: '朋友、忠诚、可托付的人。' },
  { name: '塔', text: '机构、界限、官方或高处。' },
  { name: '园子', text: '公开场合、众人、社交。' },
  { name: '山', text: '阻碍，需要绕或等。' },
  { name: '路口', text: '选择，两条都写下来再走。' },
  { name: '老鼠', text: '损耗、焦虑、慢慢减少的东西。' },
  { name: '心', text: '感情、真心、这件事在意的程度。' },
  { name: '戒指', text: '承诺、契约、循环。' },
  { name: '书', text: '知识、秘密、尚未打开的信息。' },
  { name: '信', text: '文书、信件、需要写下来。' },
  { name: '男士', text: '问事的男性，或事情里的主动一方。' },
  { name: '女士', text: '问事的女性，或事情里的承接一方。' },
  { name: '百合', text: '长辈、平和、需要时间才显的好处。' },
  { name: '太阳', text: '成功、白天、可以公开。' },
  { name: '月亮', text: '名誉、情绪、夜里的感受。' },
  { name: '钥匙', text: '解决办法已经在手里。' },
  { name: '鱼', text: '金钱、流动、生意。' },
  { name: '锚', text: '工作、固定、可以依靠的位置。' },
  { name: '十字', text: '责任、负担、必须承担的一段。' },
];

function mix(seed: number): number {
  let x = seed >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function drawLeno(seed: number, count: number) {
  const order = LENO.map((_, index) => index);
  let state = seed || 1;
  for (let i = order.length - 1; i > 0; i -= 1) {
    state = mix(state + i);
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j] ?? 0, order[i] ?? 0];
  }
  return order.slice(0, count).map((id) => LENO[id] ?? LENO[0]);
}

export function lenoArt(index: number): string {
  const n = ((index % 36) + 36) % 36;
  const a = 12 + (n % 9) * 3;
  const b = 10 + ((n * 5) % 13) * 2;
  const c = 22 + ((n * 7) % 8) * 4;
  const motifs = [
    `M${a} 40 L40 6 L${80 - a} 40 Z M40 16 V34`,
    `M14 ${b} H66 M14 ${b + 8} H${c} M14 ${Math.min(42, b + 16)} H${a + 24}`,
    `M40 6 C${a} ${b} ${c} 36 40 42 M${a} 40 H${80 - a}`,
    `M${a} 8 V40 M${Math.min(68, a + 14)} 8 V40 M${Math.min(72, a + 28)} 14 V36`,
    `M20 ${b} A${10 + (n % 7)} ${8 + (n % 5)} 0 1 ${(n % 2)} ${58 - (n % 9)} ${b}`,
    `M${a} ${b} L40 8 L${80 - (n % 15)} 24 L40 42 Z`,
  ];
  return `${motifs[n % motifs.length] ?? motifs[0]} M${6 + n} 44 h2`;
}

export function readLeno(cards: { name: string; text: string }[], spread: '三张' | '九宫' | '全牌'): Reading {
  const lines = cards.map((card, index) => `第 ${index + 1} 张${card.name}：${card.text}`);
  return {
    blocks: [
      block('spread', spread, lines),
      block('remedy', '化解与趋避', [
        spread === '三张'
          ? `为什么：三张从左到右是过去、当下、走向，中间是${cards[1]?.name ?? '这一张'}。怎么做：先处理中间这一张对应的一件具体事，不先改左右。`
          : spread === '九宫'
            ? `为什么：九宫中心是${cards[4]?.name ?? '问事'}，四角是环境。怎么做：先改中心能做的一件小事。`
            : `为什么：全牌把三十六张都摊开，问事人的位置在第 ${Math.max(1, cards.findIndex((card) => card.name === '男士' || card.name === '女士') + 1)} 张附近。怎么做：先看紧挨着的上下左右，不一次读完全桌。`,
        '牌面是近事的图像，不代替合同和事实。',
      ]),
    ],
  };
}
