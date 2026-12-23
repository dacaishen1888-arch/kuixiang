import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const site = JSON.parse(fs.readFileSync(path.join(root, 'src/content/site.json'), 'utf8'));
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const origin = 'https://kuixiang.cn';

function article(title, blocks) {
  const body = blocks.map((section) => `<h2>${section.h}</h2>${section.p.map((p) => `<p>${p}</p>`).join('')}`).join('');
  return `<article><h1>${title}</h1>${body}</article>`;
}

function faq() {
  return `<article><h1>常见问题</h1>${site.faq.map((item) => `<h2>${item.q}</h2><p>${item.a}</p>`).join('')}</article>`;
}

function stamp(file, { title, description, url, noscript }) {
  let html = file
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${title}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${description}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`)
    .replace(/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${origin}/og.png"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`);
  if (noscript) html = html.replace('<div id="root">', `<noscript>${noscript}</noscript><div id="root">`);
  return html;
}

const extras = {
  about: article(site.pages.about.title, site.pages.about.sections),
  guide: article(site.pages.guide.title, site.pages.guide.sections),
  terms: article(site.pages.terms.title, site.pages.terms.sections),
  privacy: article(site.pages.privacy.title, site.pages.privacy.sections),
  method: article(site.pages.method.title, site.pages.method.sections),
  faq: faq(),
  contact: '<article><h1>联系我们</h1><p>反馈通过邮件发出。站点不保存表单内容。</p></article>',
  sitemap: '<article><h1>站点地图</h1><p>首页、说明页和全部分组工具都列在这一页。</p></article>',
};

const TOOL = {
  bazi: ['八字', '按出生时间排四柱，查看强弱、格局和流年。真太阳时可选，解释写明依据。'],
  ziwei: ['紫微', '按农历安紫微十二宫和生年四化。夜子时可选算次日。'],
  astro: ['星座', '用天文库取行星黄经，宫位为简化普拉西德。时区按东八区理解。'],
  match: ['姻缘', '用同一套八字比较两人的五行与年支。'],
  kline: ['生辰', '把流年强弱画成走势，便于逐年查看。不是行情预测。'],
  liuyao: ['六爻', '铜钱或数字起六爻，看世应六亲。'],
  meihua: ['梅花', '按时间或数字起梅花易数，并注明当季旺衰。'],
  qimen: ['奇门', '时家转盘、拆补定局。时刻可取现在，也可取命主换算后的公历。'],
  liuren: ['大六壬', '天地盘、四课三传。月将按月支近似。'],
  xiaoliuren: ['小六壬', '用月日时或三个数字起小六壬。'],
  lots: ['灵签', '在页内摇签并阅读签诗。不上传所问之事。'],
  tarot: ['塔罗', '在页内抽牌。随机只用于当次牌阵。'],
  dreams: ['解梦', '按物象检索传统说法，当作意象备忘。'],
  almanac: ['黄历', '按节气月柱列出宜忌。'],
  zheri: ['择日', '按事项在黄历里找可用的日子。'],
  fengshui: ['风水', '按坐向看八宅方位。'],
  naming: ['起名', '按喜用和康熙笔画核对名字。'],
  lantern: ['祈福灯', '把一句心愿留在这台浏览器里。'],
  quiet: ['心斋', '坐下来呼吸。可选一到十分钟，钟声和环境音可以关掉。'],
  account: ['账户', '可选账户。排盘仍在本地完成，不上传出生时间。'],
  invite: ['引介', '引介码与象筹流水。新账户不赠送余额。'],
  recharge: ['象筹', '象筹价目。支付通道未接通时，订单保持待支付。'],
  offering: ['献案', '献案按花费排列，名字打码。不寄出物品。'],
  contact: ['联系我们', '通过邮件反馈。站点不保存表单。'],
  faq: ['常见问题', '关于准确度、阳历农历、真太阳时、隐私和口径的问答。'],
  guide: ['使用指南', '填写时间、城市、真太阳时和命例的步骤。'],
  sitemap: ['站点地图', '揆象全部页面。'],
  palm: ['相术', '手相或面相，报告另计。'],
  shushu: ['术数', '奇门、六壬、六爻与梅花等术数工具。'],
  records: ['档案', '这台浏览器里保存的命例。'],
  xiangwei: ['观象入微', '把当天黄历摊开来看。'],
  destiny: ['窥探命运', '从本命盘看这一年的主题。'],
  admin: ['管理', '站点管理。'],
};

for (const [id, html] of Object.entries(extras)) {
  const page = site.pages[id];
  const title = `${page?.title ?? (id === 'faq' ? '常见问题' : id === 'contact' ? '联系我们' : '站点地图')} · ${site.name}`;
  const description = page?.description ?? (id === 'faq' ? '揆象常见问题。' : '揆象。');
  const url = `${origin}/${id}`;
  const dir = path.join(dist, id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), stamp(index, { title, description, url, noscript: html }));
}

for (const [id, [label, description]] of Object.entries(TOOL)) {
  if (extras[id]) continue;
  const title = `${label} · ${site.name}`;
  const url = `${origin}/${id}`;
  const dir = path.join(dist, id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), stamp(index, { title, description, url }));
}

fs.writeFileSync(path.join(dist, 'index.html'), stamp(index, {
  title: `${site.name}排盘`,
  description: '揆象在浏览器里排盘。八字、紫微、奇门、黄历与起名都在本地计算，数据不上传。',
  url: `${origin}/`,
}));

let notFound = stamp(index, {
  title: '未找到这一页 · 揆象',
  description: '这个地址没有对应的页面。',
  url: `${origin}/404`,
  noscript: '<article><h1>未找到这一页</h1><p>这个地址没有对应的页面。</p></article>',
});
fs.writeFileSync(path.join(dist, '404.html'), notFound);
console.log(`prerendered ${Object.keys(extras).length + Object.keys(TOOL).length} pages`);
