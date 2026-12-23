import { PAGE_TITLE, isGroupRoute, routePath, type RouteId } from '../components/nav-data.ts';
import { SITE_NAME, SITE_ORIGIN, sitePage, type SitePageId } from './site.ts';

const TOOL: Partial<Record<RouteId, string>> = {
  desk: '揆象在浏览器里排盘。八字、紫微、奇门、黄历与起名都在本地计算，数据不上传。',
  bazi: '按出生时间排四柱，查看强弱、格局和流年。真太阳时可选，解释写明依据。',
  ziwei: '按农历安紫微十二宫和生年四化。夜子时可选算次日。',
  astro: '用天文库取行星黄经，宫位为简化普拉西德。时区按东八区理解。',
  match: '用同一套八字比较两人的五行与年支。',
  kline: '把流年强弱画成走势，便于逐年查看。不是行情预测。',
  liuyao: '铜钱或数字起六爻，看世应六亲。',
  meihua: '按时间或数字起梅花易数，并注明当季旺衰。',
  qimen: '时家转盘、拆补定局。时刻可取现在，也可取命主换算后的公历。',
  liuren: '天地盘、四课三传。月将按月支近似。',
  xiaoliuren: '用月日时或三个数字起小六壬。',
  lots: '在页内摇签并阅读签诗。不上传所问之事。',
  tarot: '在页内抽牌。随机只用于当次牌阵。',
  lenormand: '雷诺曼三张、九宫或全牌。',
  dreams: '按物象检索传统说法，当作意象备忘。',
  almanac: '按节气月柱列出宜忌。',
  zheri: '按事项在黄历里找可用的日子。',
  fengshui: '按坐向看八宅方位。',
  naming: '按喜用和康熙笔画核对名字。',
  lantern: '把一句心愿留在这台浏览器里。',
  quiet: '坐下来呼吸。可选一到十分钟，钟声和环境音可以关掉。',
  account: '可选账户。排盘仍在本地完成，不上传出生时间。',
  invite: '引介码与象筹流水。新账户不赠送余额。',
  recharge: '象筹价目。支付通道未接通时，订单保持待支付。',
  offering: '献案按花费排列，名字打码。不寄出物品。',
  contact: '通过邮件反馈。站点不保存表单。',
  faq: '关于准确度、阳历农历、真太阳时、隐私和口径的问答。',
  guide: '填写时间、城市、真太阳时和命例的步骤。',
  sitemap: '揆象全部页面。',
  unknown: '这个地址没有对应的页面。',
};

export function seoFor(route: RouteId, siteName = SITE_NAME, pageCopy?: { title: string; description: string }): { title: string; description: string; url: string } {
  const path = routePath(route);
  const url = `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
  if (route === 'about' || route === 'guide' || route === 'terms' || route === 'privacy' || route === 'method') {
    const page = pageCopy ?? sitePage(route satisfies SitePageId);
    return { title: `${page.title} · ${siteName}`, description: page.description, url };
  }
  if (isGroupRoute(route)) {
    const label = route.slice('group-'.length) as 'mingli' | 'zhanbu' | 'qianpai' | 'tangwu';
    const name = { mingli: '命理', zhanbu: '占卜', qianpai: '签牌', tangwu: '堂务' }[label];
    return { title: `${name} · ${siteName}`, description: `${name}分组下的排盘工具。计算在浏览器本地完成。`, url };
  }
  const label = route === 'desk' ? siteName : route === 'unknown' ? '未找到这一页' : PAGE_TITLE[route];
  const title = route === 'desk' ? `${siteName}排盘` : `${label} · ${siteName}`;
  return { title, description: TOOL[route] ?? `${siteName}排盘，本地计算，数据不上传。`, url };
}

export function applySeo(route: RouteId, siteName = SITE_NAME, pageCopy?: { title: string; description: string }) {
  const seo = seoFor(route, siteName, pageCopy);
  document.title = seo.title;
  setMeta('name', 'description', seo.description);
  setMeta('property', 'og:title', seo.title);
  setMeta('property', 'og:description', seo.description);
  setMeta('property', 'og:url', seo.url);
  setMeta('property', 'og:image', `${SITE_ORIGIN}/og.png`);
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:locale', 'zh_CN');
  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'robots', route === 'admin' ? 'noindex, nofollow' : 'index, follow');
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = seo.url;
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let node = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attr, key);
    document.head.appendChild(node);
  }
  node.content = content;
}
