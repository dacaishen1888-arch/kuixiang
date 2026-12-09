export type PageId =
  | 'desk' | 'bazi' | 'ziwei' | 'astro' | 'match' | 'kline'
  | 'liuyao' | 'meihua' | 'qimen' | 'liuren' | 'xiaoliuren'
  | 'lots' | 'tarot' | 'lenormand' | 'dreams'
  | 'almanac' | 'zheri' | 'fengshui' | 'naming'
  | 'about' | 'contact' | 'faq' | 'guide' | 'sitemap' | 'terms' | 'privacy' | 'method' | 'lantern' | 'quiet'
  | 'account' | 'invite' | 'recharge' | 'offering' | 'palm' | 'shushu' | 'records' | 'xiangwei' | 'admin'
  | 'destiny' | 'barrel';

export type NavItem = { id: PageId; label: string; blurb: string; answers: string };
export type GroupSlug = 'mingli' | 'zhanbu' | 'qianpai' | 'tangwu';
export type GroupRoute = `group-${GroupSlug}`;
export type RouteId = PageId | GroupRoute | 'unknown';
export type NavGroup = { id: string; slug: GroupSlug; label: string; items: NavItem[] };

export const GROUPS: NavGroup[] = [
  {
    id: 'ming',
    slug: 'mingli',
    label: '命理',
    items: [
      { id: 'bazi', label: '八字', blurb: '四柱十神，格局调候', answers: '看旺衰、格局和这十年的主题' },
      { id: 'ziwei', label: '紫微', blurb: '十二宫星，生年四化', answers: '看十二宫和四化落在哪里' },
      { id: 'astro', label: '星座', blurb: '行星宫位，相位可核', answers: '星盘 · 看行星落在哪一宫' },
      { id: 'match', label: '姻缘', blurb: '两造对照，合冲刑害', answers: '合盘 · 看两人的五行与年支' },
      { id: 'kline', label: '生辰', blurb: '流年走势，逐年可查', answers: '流年 · 看哪几年宜进、哪几年宜守' },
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
      { id: 'fengshui', label: '风水', blurb: '坐向八宅，方位安排', answers: '八宅 · 看这个坐向哪一方更合适' },
      { id: 'naming', label: '起名', blurb: '喜用五格，笔画可核', answers: '看名字的笔画和五行' },
      { id: 'lantern', label: '祈福灯', blurb: '为某人点一盏，按时长计', answers: '写给谁、点多久，未支付不会点亮' },
      { id: 'palm', label: '相术', blurb: '手相或面相，报告另计', answers: '手相 / 面相' },
      { id: 'quiet', label: '心斋', blurb: '计时呼吸，不排盘', answers: '跟着圆圈吸气、停住、呼气' },
    ],
  },
];

export const PAGE_TITLE: Record<PageId, string> = {
  desk: '案头',
  bazi: '八字',
  ziwei: '紫微',
  astro: '星座',
  match: '姻缘',
  kline: '生辰',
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
  fengshui: '风水',
  naming: '起名',
  about: '关于揆象',
  contact: '联系我们',
  faq: '常见问题',
  guide: '使用指南',
  sitemap: '站点地图',
  terms: '用户协议',
  privacy: '隐私说明',
  method: '玄算说明',
  lantern: '祈福',
  quiet: '心斋',
  palm: '相术',
  shushu: '术数',
  records: '个人档案',
  account: '账户',
  invite: '引介',
  recharge: '象筹',
  offering: '献案',
  xiangwei: '观象入微',
  destiny: '窥探命运',
  barrel: '竹筒样稿',
  admin: '管理',
};

export const ACCOUNT_PAGES = ['account', 'invite', 'recharge', 'offering'] as const satisfies readonly PageId[];

export const ALL_PAGES: PageId[] = GROUPS.flatMap((group) => group.items.map((item) => item.id));

export function groupOf(page: PageId): NavGroup | null {
  return GROUPS.find((group) => group.items.some((item) => item.id === page)) ?? null;
}

export function groupBySlug(slug: string): NavGroup | null {
  return GROUPS.find((group) => group.slug === slug) ?? null;
}

const INFO_PAGES = ['about', 'contact', 'faq', 'guide', 'sitemap', 'terms', 'privacy', 'method'] as const;
const EXTRA_PAGES = ['shushu', 'records', 'admin'] as const;

export const SHUSHU_IDS = ['ziwei', 'qimen', 'meihua', 'liuyao', 'liuren', 'xiaoliuren'] as const satisfies readonly PageId[];

export function routeHash(id: RouteId): string {
  if (id === 'unknown') return '404';
  return id.startsWith('group-') ? `group/${id.slice('group-'.length)}` : id;
}

export function routePath(id: RouteId): string {
  if (id === 'desk') return '/';
  if (id === 'unknown') return '/404';
  if (id === 'barrel') return '/barrel-demo';
  if (id.startsWith('group-')) return `/group/${id.slice('group-'.length)}`;
  return `/${id}`;
}

export function canonicalRoute(id: RouteId): RouteId {
  if (id === 'lenormand') return 'tarot';
  if (id === 'group-mingli') return 'bazi';
  if (id === 'group-zhanbu') return 'liuyao';
  if (id === 'group-qianpai') return 'lots';
  if (id === 'group-tangwu') return 'almanac';
  return id;
}

export function readRoute(raw: string): RouteId {
  const id = raw.replace(/^#/, '').replace(/^\/+/, '').replace(/\/+$/, '');
  if (id === '' || id === 'index.html') return 'desk';
  if (id === '404') return 'unknown';
  if (id === 'zodiac' || id === 'chart') return 'astro';
  if (id === 'lenormand') return 'tarot';
  if (id === 'qianpai') return 'lots';
  if (id === 'pray') return 'lantern';
  if (id === 'zen') return 'quiet';
  if (id === 'xiangwei') return 'xiangwei';
  if (id === 'destiny') return 'destiny';
  if (id === 'barrel-demo') return 'barrel';
  if (id === 'group/mingli') return 'bazi';
  if (id === 'group/zhanbu') return 'liuyao';
  if (id === 'group/qianpai') return 'lots';
  if (id === 'group/tangwu') return 'almanac';
  return (['desk', ...ALL_PAGES, ...INFO_PAGES, ...ACCOUNT_PAGES, ...EXTRA_PAGES] as string[]).includes(id) ? id as PageId : 'unknown';
}

export function knownPaths(): string[] {
  const routes: RouteId[] = [
    ...ALL_PAGES,
    ...INFO_PAGES,
    ...ACCOUNT_PAGES,
    'group-mingli',
    'group-zhanbu',
    'group-qianpai',
    'group-tangwu',
    ...EXTRA_PAGES,
  ];
  return [...new Set([...routes.map(routePath), '/zodiac', '/zen'])].filter((path) => path !== '/' && path !== '/404');
}

export function isGroupRoute(route: RouteId): route is GroupRoute {
  return route === 'group-mingli' || route === 'group-zhanbu' || route === 'group-qianpai' || route === 'group-tangwu';
}

export function activeGroup(route: RouteId): NavGroup | null {
  if (isGroupRoute(route)) return groupBySlug(route.slice('group-'.length));
  if (route === 'desk' || route === 'unknown') return null;
  return groupOf(route);
}
