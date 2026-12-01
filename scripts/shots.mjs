import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (err) => logs.push(String(err)));

async function prepare(hash) {
  await page.goto(`http://127.0.0.1:47321/#${hash}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 250));
  if (hash === 'qimen') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('用命主时刻'))?.click());
    await new Promise((r) => setTimeout(r, 200));
  }
  if (hash === 'naming') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('生成候选'))?.click());
    await new Promise((r) => setTimeout(r, 500));
  }
  if (hash === 'lots') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((el) => el.textContent === '摇签')?.click());
    await new Promise((r) => setTimeout(r, 900));
  }
  if (hash === 'liuyao') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((el) => el.textContent === '按此刻起卦')?.click());
    await new Promise((r) => setTimeout(r, 200));
  }
  if (hash === 'tarot') {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((el) => el.textContent === '抽牌')?.click());
    await new Promise((r) => setTimeout(r, 200));
  }
}

function audit() {
  const inputs = [...document.querySelectorAll('input, select, textarea')].filter((el) => el.getBoundingClientRect().width > 0);
  const charts = [...document.querySelectorAll('.ziwei, .qimen, .pillars, .house-grid, .month, .center-card')];
  let hits = 0;
  for (const input of inputs) {
    const a = input.getBoundingClientRect();
    for (const chart of charts) {
      const b = chart.getBoundingClientRect();
      const overlap = a.right > b.left + 1 && a.left < b.right - 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1;
      if (overlap) hits += 1;
    }
  }
  const palaces = [...document.querySelectorAll('.palace')].map((el) => {
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height) };
  });
  const widths = new Set(palaces.map((p) => p.w));
  const heights = new Set(palaces.map((p) => p.h));
  const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  return { hits, overflow, palaceWidths: [...widths], palaceHeights: [...heights], nav: document.querySelector('.plaque')?.textContent ?? '' };
}

const pages = ['desk', 'bazi', 'ziwei', 'qimen', 'lots', 'dreams', 'naming', 'match', 'almanac', 'fengshui', 'liuyao', 'tarot', 'zodiac'];
const problems = [];
for (const [folder, width, height] of [['1920', 1920, 1080], ['1366', 1366, 768], ['1280', 1280, 800]]) {
  const dir = `/opt/cursor/artifacts/${folder}`;
  fs.mkdirSync(dir, { recursive: true });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  for (const hash of pages) {
    await prepare(hash);
    const report = await page.evaluate(audit);
    if (!report.nav.includes('揭象')) problems.push(`${folder} ${hash} missing plaque`);
    if (report.hits) problems.push(`${folder} ${hash} overlap ${report.hits}`);
    if (report.overflow) problems.push(`${folder} ${hash} horizontal overflow`);
    if (hash === 'ziwei' && (report.palaceWidths.length > 1 || report.palaceHeights.length > 1)) {
      problems.push(`${folder} ziwei uneven ${report.palaceWidths} x ${report.palaceHeights}`);
    }
    await page.screenshot({ path: `${dir}/${hash}.png` });
    if (folder === '1920' && hash === 'desk') {
      fs.copyFileSync(`${dir}/${hash}.png`, '/opt/cursor/artifacts/hero.png');
      const metrics = await page.evaluate(() => {
        const box = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, top: Math.round(r.top), bottom: Math.round(r.bottom) };
        };
        return {
          tab: box('.tab'),
          tabOn: box('.tab.on'),
          plaque: box('.plaque'),
          today: box('.today-card'),
          lot: box('.lot-btn'),
          title: box('.hero-title'),
          heroBtn: box('.hero-actions .btn'),
          overflowY: document.documentElement.scrollHeight,
          client: document.documentElement.clientWidth,
        };
      });
      console.log('METRICS', JSON.stringify(metrics));
      await page.evaluate(() => document.querySelector('.entry-grid')?.scrollIntoView({ block: 'start' }));
      await new Promise((r) => setTimeout(r, 200));
      await page.screenshot({ path: `${dir}/entries.png` });
    }
    console.log(folder, hash, JSON.stringify(report));
  }
}
fs.mkdirSync('/cursor/stores/self/artifacts/1920', { recursive: true });
for (const name of fs.readdirSync('/opt/cursor/artifacts/1920')) {
  fs.copyFileSync(`/opt/cursor/artifacts/1920/${name}`, `/cursor/stores/self/artifacts/1920/${name}`);
}
if (fs.existsSync('/opt/cursor/artifacts/hero.png')) {
  fs.copyFileSync('/opt/cursor/artifacts/hero.png', '/cursor/stores/self/artifacts/1920/hero.png');
}
console.log('PAGEERRORS', logs);
console.log('PROBLEMS', problems);
if (problems.length || logs.length) process.exit(1);
await browser.close();
