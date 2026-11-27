import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const out = '/tmp/kuixiang-shots';
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const logs = [];
page.on('pageerror', (err) => logs.push(String(err)));
await page.setViewport({ width: 1440, height: 1000 });

async function open(hash) {
  await page.goto(`http://127.0.0.1:47321/#${hash}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 350));
}
async function shot(name) {
  const text = await page.evaluate(() => document.body.innerText);
  fs.writeFileSync(`${out}/${name}.txt`, text);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  return text;
}

await open('desk');
const desk = await shot('desk');
if (!desk.includes('庚午') || !desk.includes('揆象')) throw new Error('desk missing pillars');

await open('bazi');
const bazi = await shot('bazi');
if (!bazi.includes('路旁土') || !bazi.includes('日主偏旺') || !bazi.includes('顺排')) throw new Error('bazi');

await open('ziwei');
const ziwei = await shot('ziwei');
if (!ziwei.includes('火六局') || !ziwei.includes('破军')) throw new Error('ziwei');
if (!ziwei.includes('太阳') || !ziwei.includes('禄')) throw new Error('ziwei sihua');

await open('qimen');
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('用命主时刻'));
  button?.click();
});
await new Promise((r) => setTimeout(r, 300));
const qimen = await shot('qimen');
if (!qimen.includes('阳遁上元四局')) throw new Error('qimen label: ' + qimen.slice(0, 400));
if (!qimen.includes('天芮') || !qimen.includes('死门') || !qimen.includes('甲戌')) throw new Error('qimen details');

await open('fengshui');
const feng = await shot('fengshui');
if (!feng.includes('坎宅') || !feng.includes('东四')) throw new Error('fengshui');
if (!feng.includes('生气')) throw new Error('fengshui star');

await open('almanac');
const alma = await shot('almanac');
if (!alma.includes('宜') || !alma.includes('择日')) throw new Error('almanac');

await open('naming');
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.includes('生成候选'));
  button?.click();
});
await new Promise((r) => setTimeout(r, 800));
const naming = await shot('naming');
if (!naming.includes('喜用') || !naming.includes('天格')) throw new Error('naming');
if (!naming.includes('结构') && !naming.includes('可用') && !naming.includes('平常')) throw new Error('naming score');

await page.setViewport({ width: 390, height: 844 });
await open('bazi');
await shot('bazi-mobile');

console.log('ok', logs);
await browser.close();
