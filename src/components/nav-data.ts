export type PageId =
  | 'desk' | 'bazi' | 'ziwei' | 'astro' | 'match' | 'kline'
  | 'liuyao' | 'meihua' | 'qimen' | 'liuren' | 'xiaoliuren'
  | 'lots' | 'tarot' | 'lenormand' | 'dreams'
  | 'almanac' | 'zheri' | 'fengshui' | 'naming';

export type NavItem = { id: PageId; label: string; blurb: string };
export type NavGroup = { id: string; label: string; items: NavItem[] };

export const GROUPS: NavGroup[] = [
  {
    id: 'ming',
    label: '命理',
    items: [
      { id: 'bazi', label: '八字', blurb: '四柱十神，格局调候' },
      { id: 'ziwei', label: '紫微', blurb: '十二宫星，生年四化' },
      { id: 'astro', label: '星盘', blurb: '行星宫位，相位可核' },
      { id: 'match', label: '合婚', blurb: '两造对照，合冲刑害' },
      { id: 'kline', label: '人生K线', blurb: '流年走势，逐年可查' },
    ],
  },
  {
    id: 'zhan',
    label: '占卜',
    items: [
      { id: 'liuyao', label: '六爻', blurb: '铜钱起卦，世应六亲' },
      { id: 'meihua', label: '梅花', blurb: '随时起卦，体用断事' },
      { id: 'qimen', label: '奇门', blurb: '时家转盘，门星神将' },
      { id: 'liuren', label: '大六壬', blurb: '天地盘课，四课三传' },
      { id: 'xiaoliuren', label: '小六壬', blurb: '月日时课，六神吉凶' },
    ],
  },
  {
    id: 'qian',
    label: '签牌',
    items: [
      { id: 'lots', label: '灵签', blurb: '摇签查阅，诗解在页' },
      { id: 'tarot', label: '塔罗', blurb: '牌阵正逆，当场可看' },
      { id: 'lenormand', label: '雷诺曼', blurb: '三十六牌，近事图像' },
      { id: 'dreams', label: '解梦', blurb: '物象检索，意象备忘' },
    ],
  },
  {
    id: 'tang',
    label: '堂务',
    items: [
      { id: 'almanac', label: '黄历', blurb: '宜忌神煞，月历可翻' },
      { id: 'zheri', label: '择日', blurb: '按事选吉日' },
      { id: 'fengshui', label: '户型', blurb: '坐向八宅，方位安排' },
      { id: 'naming', label: '起名', blurb: '喜用五格，笔画可核' },
    ],
  },
];

export const PAGE_TITLE: Record<PageId, string> = {
  desk: '案头',
  bazi: '八字',
  ziwei: '紫微',
  astro: '星盘',
  match: '合婚',
  kline: '人生K线',
  liuyao: '六爻',
  meihua: '梅花',
  qimen: '奇门',
  liuren: '大六壬',
  xiaoliuren: '小六壬',
  lots: '灵签',
  tarot: '塔罗',
  lenormand: '雷诺曼',
  dreams: '解梦',
  almanac: '黄历',
  zheri: '择日',
  fengshui: '户型',
  naming: '起名',
};

export const ALL_PAGES: PageId[] = GROUPS.flatMap((group) => group.items.map((item) => item.id));

export function groupOf(page: PageId): string | null {
  return GROUPS.find((group) => group.items.some((item) => item.id === page))?.id ?? null;
}
