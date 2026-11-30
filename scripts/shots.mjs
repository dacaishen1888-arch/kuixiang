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
  await new Promise((r) => setTimeout(r, 300));
  if (hash === 'qimen') {
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('用命主时刻'));
      button?.click();
    });
    await new Promise((r) => setTimeout(r, 250));
  }
  if (hash === 'naming') {
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('生成候选'));
      button?.click();
    });
    await new Promise((r) => setTimeout(r, 600));
  }
}

const pages = ['desk', 'bazi', 'ziwei', 'qimen', 'fengshui', 'almanac', 'naming'];
for (const [folder, width, height] of [['1920', 1920, 1080], ['1366', 1366, 768]]) {
  const dir = `/opt/cursor/artifacts/${folder}`;
  fs.mkdirSync(dir, { recursive: true });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  for (const hash of pages) {
    await prepare(hash);
    const text = await page.evaluate(() => document.body.innerText);
    if (!text.includes('揆象')) throw new Error(`${folder} ${hash} missing brand`);
    if (hash === 'bazi' && !text.includes('天德')) throw new Error('shensha missing');
    if (hash === 'ziwei' && !text.includes('三方四正')) throw new Error('triad missing');
    if (hash === 'qimen' && !text.includes('阳遁上元四局')) throw new Error('qimen missing');
    if (hash === 'almanac' && !text.includes('彭祖')) throw new Error('pengzu missing');
    if (hash === 'naming' && !text.includes('收藏')) throw new Error('fav missing');
    await page.screenshot({ path: `${dir}/${hash}.png` });
    console.log(folder, hash);
  }
}
console.log('errors', logs);
await browser.close();
