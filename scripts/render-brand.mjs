import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome'].find((path) => fs.existsSync(path));
const font = fs.readFileSync(new URL('../src/fonts/noto-serif-sc-600.woff2', import.meta.url)).toString('base64');
const mark = fs.readFileSync(new URL('../public/logo-mark.svg', import.meta.url), 'utf8');
const favicon = fs.readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();

async function raster(svg, size, file, scale = 1) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: scale });
  const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setContent(`<!doctype html><style>html,body{margin:0;background:transparent}</style>${sized}`, { waitUntil: 'load' });
  await page.screenshot({ path: file, omitBackground: true, type: 'png' });
}

await raster(favicon, 32, new URL('../public/favicon-32.png', import.meta.url).pathname);
await raster(favicon, 180, new URL('../public/apple-touch-icon.png', import.meta.url).pathname);
await raster(favicon, 192, new URL('../public/icon-192.png', import.meta.url).pathname);
await raster(favicon, 512, new URL('../public/icon-512.png', import.meta.url).pathname);

await page.setViewport({ width: 640, height: 220, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html>
<style>
@font-face { font-family: "KX Serif"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 600; }
html,body{margin:0;background:#0c0610;color:#e3c98d}
.row{display:flex;align-items:flex-end;gap:28px;padding:28px}
.cap{font:12px sans-serif;letter-spacing:.14em;color:#c9a464;margin-top:6px}
.lock{display:flex;align-items:center;gap:12px}
.lock strong{font-family:"KX Serif",serif;font-size:42px;letter-spacing:.18em;font-weight:600}
.lock em{display:block;font-style:normal;font-size:11px;letter-spacing:.28em;color:#c9a464}
</style>
<div class="row">
  <div>${mark.replace('<svg ', '<svg width="24" height="24" ')}<div class="cap">24</div></div>
  <div>${mark.replace('<svg ', '<svg width="32" height="32" ')}<div class="cap">32</div></div>
  <div>${mark.replace('<svg ', '<svg width="40" height="40" ')}<div class="cap">40</div></div>
  <div>${mark.replace('<svg ', '<svg width="96" height="96" ')}<div class="cap">96</div></div>
  <div class="lock">${mark.replace('<svg ', '<svg width="64" height="64" ')}<span><strong>揆象</strong><em>KUIXIANG</em></span></div>
</div>`, { waitUntil: 'load' });
await page.screenshot({ path: '/tmp/logo-sizes.png', type: 'png' });

await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html>
<style>
@font-face { font-family: "KX Serif"; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 600; }
html,body{margin:0;width:1200px;height:630px;background:#12060f;color:#f8eef3;font-family:"KX Serif",serif}
.og{box-sizing:border-box;width:1200px;height:630px;display:flex;align-items:center;gap:72px;padding:72px 88px;background:
  radial-gradient(520px 280px at 18% 50%, rgba(227,201,141,.14), transparent 70%),
  linear-gradient(180deg,#1a0a18,#0c0610)}
h1{margin:0;font-size:108px;letter-spacing:.22em;font-weight:600;color:#e3c98d}
em{display:block;margin-top:8px;font-style:normal;font-family:sans-serif;letter-spacing:.42em;font-size:18px;color:#c9a464}
p{margin:28px 0 0;font-family:sans-serif;font-size:28px;letter-spacing:.08em;color:#ead6e2}
small{display:block;margin-top:36px;font-family:sans-serif;letter-spacing:.2em;color:#c9a464;font-size:16px}
</style>
<div class="og">
  ${mark.replace('<svg ', '<svg width="300" height="300" ')}
  <div>
    <h1>揆象</h1>
    <em>KUIXIANG</em>
    <p>把出生时间排成可以核对的盘。</p>
    <small>本地推算 · 数据不上传</small>
  </div>
</div>`, { waitUntil: 'load' });
await page.screenshot({ path: new URL('../public/og.png', import.meta.url).pathname, type: 'png' });
await browser.close();
console.log('brand assets written');
