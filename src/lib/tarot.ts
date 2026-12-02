export type TarotCard = {
  id: number;
  name: string;
  arcana: '大阿卡纳' | '小阿卡纳';
  upright: string;
  reversed: string;
};

const MAJORS: [string, string, string][] = [
  ['愚者', '起步轻装，允许未知', '鲁莽或逃避准备'],
  ['魔术师', '资源就在手头，可以动手', '空有手法，意图不诚'],
  ['女祭司', '先安静观察，答案在内侧', '隐瞒过久，信息不通'],
  ['皇后', '滋养与产出，照顾能结果', '过度包揽，自己枯竭'],
  ['皇帝', '立规矩，把结构搭起来', '僵硬控制，听不进话'],
  ['教皇', '向传统或导师请教', '教条压过实情'],
  ['恋人', '价值对齐后的选择', '犹豫或关系里的拉扯'],
  ['战车', '目标明确就能推进', '方向分裂，硬冲'],
  ['力量', '柔中有定，慢慢驯服', '硬压情绪，反弹'],
  ['隐者', '独自想清楚再出门', '孤立，拒绝帮助'],
  ['命运之轮', '时运转动，抓住这一转', '抗拒变化，错过窗口'],
  ['正义', '把账和理说平', '偏颇，逃避责任'],
  ['倒吊人', '换个角度看，暂停也是方法', '无谓的拖延'],
  ['死亡', '旧阶段该结束了', '抓着不放'],
  ['节制', '配比与节奏，少即是够', '过度或失衡'],
  ['恶魔', '看清束缚，多半是习惯', '沉溺，推给外界'],
  ['高塔', '突然的真相，先保安全', '否认裂缝'],
  ['星星', '希望还在，按小步恢复', '空等，不行动'],
  ['月亮', '感受很响，事实未明', '被想象吓住'],
  ['太阳', '公开、明朗、可分享', '表面光鲜，内里未稳'],
  ['审判', '回应召唤，做个了断', '自我审判过重'],
  ['世界', '一个循环完成，可以收成', '差最后一步却停住'],
];

const SUITS = ['权杖', '圣杯', '宝剑', '星币'] as const;
const RANKS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '侍从', '骑士', '王后', '国王'] as const;
const SUIT_THEME: Record<(typeof SUITS)[number], string> = {
  权杖: '行动与热情',
  圣杯: '情感与关系',
  宝剑: '思考与决断',
  星币: '物质与手艺',
};

function minorText(suit: string, rank: string, theme: string, reversed: boolean): string {
  const stage = rank === '一' ? '开端' : rank === '十' ? '满载' : '过程';
  return reversed
    ? `${suit}${rank}逆位：${theme}走偏，${stage}需要收回来重排。`
    : `${suit}${rank}正位：${theme}的${stage}，按牌面步调推进即可。`;
}

export const DECK: TarotCard[] = [
  ...MAJORS.map(([name, upright, reversed], index) => ({
    id: index,
    name,
    arcana: '大阿卡纳' as const,
    upright,
    reversed,
  })),
  ...SUITS.flatMap((suit, suitIndex) => RANKS.map((rank, rankIndex) => ({
    id: 22 + suitIndex * 14 + rankIndex,
    name: `${suit}${rank}`,
    arcana: '小阿卡纳' as const,
    upright: minorText(suit, rank, SUIT_THEME[suit], false),
    reversed: minorText(suit, rank, SUIT_THEME[suit], true),
  }))),
];

export type Drawn = { card: TarotCard; reversed: boolean };

function mix(seed: number): number {
  let x = seed >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** 同一组种子抽出同一套牌序与正逆位。 */
export function drawTarot(seed: number, count: number): Drawn[] {
  const order = DECK.map((_, index) => index);
  let state = seed || 1;
  for (let i = order.length - 1; i > 0; i -= 1) {
    state = mix(state + i);
    const j = state % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, count).map((id, index) => {
    state = mix(state + index + 3);
    return { card: DECK[id], reversed: state % 5 === 0 };
  });
}

export const SPREADS = [
  { id: 'one', name: '单张', count: 1, slots: ['此刻'] },
  { id: 'three', name: '三张', count: 3, slots: ['过去', '现在', '走向'] },
  { id: 'cross', name: '凯尔特十字', count: 10, slots: ['现状', '交叉', '根由', '过去', '可能', '近未来', '自我', '环境', '希望', '结果'] },
  { id: 'rel', name: '关系', count: 5, slots: ['你', '对方', '之间', '阻碍', '走向'] },
  { id: 'choice', name: '抉择', count: 5, slots: ['问题', '甲', '乙', '甲的结果', '乙的结果'] },
  { id: 'year', name: '一年', count: 6, slots: ['主题', '春', '夏', '秋', '冬', '收束'] },
] as const;
