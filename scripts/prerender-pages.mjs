import fs from 'node:fs';
import path from 'node:path';
import { knownPaths } from '../src/components/nav-data.ts';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const site = JSON.parse(fs.readFileSync(path.join(root, 'src/content/site.json'), 'utf8'));
const index = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

function article(title, blocks) {
  const body = blocks.map((section) => `<h2>${section.h}</h2>${section.p.map((p) => `<p>${p}</p>`).join('')}`).join('');
  return `<article><h1>${title}</h1>${body}</article>`;
}

function faq() {
  return `<article><h1>常见问题</h1>${site.faq.map((item) => `<h2>${item.q}</h2><p>${item.a}</p>`).join('')}</article>`;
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

for (const [id, html] of Object.entries(extras)) {
  const page = site.pages[id];
  const title = `${page?.title ?? (id === 'faq' ? '常见问题' : id === 'contact' ? '联系我们' : '站点地图')} · ${site.name}`;
  const description = page?.description ?? (id === 'faq' ? '揆象常见问题。' : '揆象。');
  const url = `${site.origin}/${id}`;
  let file = index
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
    .replace('<div id="root">', `<noscript>${html}</noscript><div id="root">`);
  const dir = path.join(dist, id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), file);
}
let notFound = index
  .replace(/<title>.*?<\/title>/, '<title>未找到这一页 · 揆象</title>')
  .replace(/<meta name="description" content="[^"]*"/, '<meta name="description" content="这个地址没有对应的页面。"')
  .replace('<div id="root">', '<noscript><article><h1>未找到这一页</h1><p>这个地址没有对应的页面。</p></article></noscript><div id="root">');
fs.writeFileSync(path.join(dist, '404.html'), notFound);
let shells = 0;
for (const routePath of knownPaths()) {
  const dir = path.join(dist, routePath.replace(/^\//, ''));
  const file = path.join(dir, 'index.html');
  if (fs.existsSync(file)) continue;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, index);
  shells += 1;
}
console.log(`prerendered ${Object.keys(extras).length} pages, ${shells} route shells`);
