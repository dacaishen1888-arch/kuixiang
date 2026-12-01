export type PageId =
  | 'desk' | 'bazi' | 'ziwei' | 'astro' | 'match' | 'kline'
  | 'liuyao' | 'meihua' | 'qimen' | 'liuren' | 'xiaoliuren'
  | 'lots' | 'tarot' | 'lenormand' | 'dreams'
  | 'almanac' | 'zheri' | 'fengshui' | 'naming';

export type NavItem = { id: PageId; label: string; blurb: string; answers: string };
export type GroupSlug = 'mingli' | 'zhanbu' | 'qianpai' | 'tangwu';
export type GroupRoute = `group-${GroupSlug}`;
export type RouteId = PageId | GroupRoute;
export type NavGroup = { id: string; slug: GroupSlug; label: string; items: NavItem[] };

export const GROUPS: NavGroup[] = [
  {
    id: 'ming',
    slug: 'mingli',
    label: '命理',
    items: [
      { id: 'bazi', label: '八字', blurb: '四柱十神，格局调候', answers: '看旺衰、格局和这十年的主题' },
      { id: 'ziwei', label: '紫微', blurb: '十二宫星，生年四化', answers: '看十二宫和四化落在哪里' },
      { id: 'astro', label: '星盘', blurb: '行星宫位，相位可核', answers: '看行星落在哪一宫、成什么相位' },
      { id: 'match', label: '合婚', blurb: '两造对照，合冲刑害', answers: '看两人的五行与年支是否相配' },
      { id: 'kline', label: '人生K线', blurb: '流年走势，逐年可查', answers: '看哪几年宜进、哪几年宜守' },
    ],
  },
  {
    id: 'zhan',
    slug: 'zhanbu',
    label: '占卜',
    items: [
      { id: 'liuyao', label: '六爻', blurb: '铜钱起卦，世应六亲', answers: '看这件事此刻宜进还是宜等' },
      { id: 'meihua', label: '梅花', blurb: '随时起卦，体用断事', answers: '看体用谁占上风' },
      { id: 'qimen', label: '奇门', blurb: '时家转盘，门星神将', answers: '看这个时辰该朝哪一方' },
      { id: 'liuren', label: '大六壬', blurb: '天地盘课，四课三传', answers: '看三传从哪开始、落到哪' },
      { id: 'xiaoliuren', label: '小六壬', blurb: '月日时课，六神吉凶', answers: '看眼下这一步落在哪一课' },
    ],
  },
  {
    id: 'qian',
    slug: 'qianpai',
    label: '签牌',
    items: [
      { id: 'lots', label: '灵签', blurb: '摇签查阅，诗解在页', answers: '看一支签的诗在说什么' },
      { id: 'tarot', label: '塔罗', blurb: '牌阵正逆，当场可看', answers: '看这组牌指向哪一件事' },
      { id: 'lenormand', label: '雷诺曼', blurb: '三十六牌，近事图像', answers: '看近事的图像怎么排列' },
      { id: 'dreams', label: '解梦', blurb: '物象检索，意象备忘', answers: '查一个物象通常怎么理解' },
    ],
  },
  {
    id: 'tang',
    slug: 'tangwu',
    label: '堂务',
    items: [
      { id: 'almanac', label: '黄历', blurb: '宜忌神煞，月历可翻', answers: '看今天宜做什么、忌做什么' },
      { id: 'zheri', label: '择日', blurb: '按事选吉日', answers: '看哪一天适合办这件事' },
      { id: 'fengshui', label: '户型', blurb: '坐向八宅，方位安排', answers: '看这个坐向哪一方更合适' },
      { id: 'naming', label: '起名', blurb: '喜用五格，笔画可核', answers: '看名字的笔画和五行' },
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

export function groupOf(page: PageId): NavGroup | null {
  return GROUPS.find((group) => group.items.some((item) => item.id === page)) ?? null;
}

export function groupBySlug(slug: string): NavGroup | null {
  return GROUPS.find((group) => group.slug === slug) ?? null;
}

export function routeHash(id: RouteId): string {
  return id.startsWith('group-') ? `group/${id.slice('group-'.length)}` : id;
}

export function readRoute(hash: string): RouteId {
  const id = hash.replace(/^#/, '');
  if (id === 'zodiac') return 'astro';
  const slug = /^group\/(mingli|zhanbu|qianpai|tangwu)$/.exec(id)?.[1];
  if (slug) return `group-${slug}` as GroupRoute;
  return (['desk', ...ALL_PAGES] as string[]).includes(id) ? id as PageId : 'desk';
}

export function activeGroup(route: RouteId): NavGroup | null {
  if (route.startsWith('group-')) return groupBySlug(route.slice('group-'.length));
  if (route === 'desk') return null;
  return groupOf(route as PageId);
}
