import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('复测', () => {
  it.skipIf(!chrome || !existsSync('/workspace/dist/index.html'))('失败项在 dist 上的数值', async () => {
    const port = 47701;
    const server: ChildProcess = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: '/workspace', stdio: 'ignore' });
    const problems: string[] = [];
    const table: Array<Record<string, string | number>> = [];
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        const redirects = readFileSync('/workspace/dist/_redirects', 'utf8');
        const xiangwei = /\/xiangwei\s+\/index\.html\s+200/.test(redirects);
        table.push({ item: 'xiangwei 规则', value: xiangwei ? '有' : '无' });
        if (!xiangwei) problems.push('缺 xiangwei 重定向');

        for (const width of [1440, 1280, 1024]) {
          await page.setViewport({ width, height: width === 1024 ? 720 : 900 });
          await page.goto(`http://127.0.0.1:${port}/astro`, { waitUntil: 'networkidle0' });
          const align = await page.evaluate(() => {
            const bar = document.querySelector('.bar-wrap')!.getBoundingClientRect();
            const frame = document.querySelector('.frame')!.getBoundingClientRect();
            const banner = document.querySelector('.page-banner')!.getBoundingClientRect();
            const head = document.querySelector('.glassbar')!.getBoundingClientRect();
            return {
              bar: Math.round(bar.width),
              frame: Math.round(frame.width),
              banner: Math.round(banner.width),
              left: Math.round(bar.left - frame.left),
              headH: Math.round(head.height),
            };
          });
          table.push({ item: `对齐 ${width}`, value: `头${align.bar} 栏${align.frame} 幅${align.banner} 左差${align.left} 头高${align.headH}` });
          if (Math.abs(align.bar - align.frame) > 1 || Math.abs(align.bar - align.banner) > 1 || Math.abs(align.left) > 1) problems.push(`对齐 ${width}`);
          if (align.headH !== 88) problems.push(`头高 ${width} ${align.headH}`);
        }

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
        const head = await page.evaluate(() => {
          const icon = document.querySelector('.today-mini svg')!.getBoundingClientRect();
          const date = document.querySelector('.today-solar')!.getBoundingClientRect();
          const palm = [...document.querySelectorAll('.nav-tile')].find((node) => node.textContent?.includes('相术'))!.getBoundingClientRect();
          const brand = document.querySelector('.brand.plaque')!.getBoundingClientRect();
          const overlap = !(palm.right <= brand.left + 1 || palm.left >= brand.right - 1 || palm.bottom <= brand.top || palm.top >= brand.bottom);
          const textOverlap = !(icon.bottom <= date.top + 1 || date.bottom <= icon.top + 1 || icon.right <= date.left + 1);
          return { overlap, textOverlap, palmR: Math.round(palm.right), brandL: Math.round(brand.left), iconB: Math.round(icon.bottom), dateT: Math.round(date.top) };
        });
        table.push({ item: '黄历/相术', value: `字重叠=${head.textOverlap} 相术压=${head.overlap} 相术右${head.palmR} 标左${head.brandL}` });
        if (head.overlap || head.textOverlap) problems.push('页头重叠');

        await page.setViewport({ width: 800, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/lantern`, { waitUntil: 'networkidle0' });
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
        table.push({ item: '祈福 800 横滑', value: scroll });
        if (scroll > 800) problems.push(`横滑 ${scroll}`);

        for (const [width, height] of [[1440, 900], [1280, 720], [1024, 619]] as const) {
          await page.setViewport({ width, height });
          await page.goto(`http://127.0.0.1:${port}/lantern`, { waitUntil: 'networkidle0' });
          const lamp = await page.evaluate((vh) => {
            const svg = document.querySelector('.wish-lantern')!.getBoundingClientRect();
            const line = document.querySelector('.lamp-line')!.getBoundingClientRect();
            const field = document.querySelector('.pray-fields')!.getBoundingClientRect();
            const price = document.querySelector('.duration-cards')!.getBoundingClientRect();
            const button = document.querySelector('.pray-submit')!.getBoundingClientRect();
            const box = document.querySelector('.anon-check input')!.getBoundingClientRect();
            return {
              w: Math.round(svg.width),
              lineB: Math.round(line.bottom),
              fieldT: Math.round(field.top),
              priceB: Math.round(price.bottom),
              btnB: Math.round(button.bottom),
              box: Math.round(box.width),
              vh,
            };
          }, height);
          table.push({ item: `祈福 ${width}`, value: `灯${lamp.w} 说明底${lamp.lineB} 表单顶${lamp.fieldT} 价格底${lamp.priceB} 按钮底${lamp.btnB} 勾${lamp.box}` });
          if (lamp.w < 110 || lamp.w > 136) problems.push(`灯宽 ${width} ${lamp.w}`);
          if (lamp.lineB > lamp.fieldT) problems.push(`说明重叠 ${width}`);
          if (lamp.priceB > height - 16 || lamp.btnB > height - 16) problems.push(`祈福按钮出屏 ${width} ${lamp.btnB}`);
          if (lamp.box < 16 || lamp.box > 18) problems.push(`勾选 ${lamp.box}`);
        }

        for (const [width, height] of [[1440, 900], [1280, 720], [1024, 619]] as const) {
          await page.setViewport({ width, height });
          await page.goto(`http://127.0.0.1:${port}/lots`, { waitUntil: 'networkidle0' });
          const lots = await page.evaluate(() => {
            const tube = document.querySelector('.lot-tube')!.getBoundingClientRect();
            const button = document.querySelector('.lots-go')!.getBoundingClientRect();
            const go = document.querySelector('.lots-go');
            const hit = document.elementFromPoint(button.left + button.width / 2, button.top + 8);
            return { tw: Math.round(tube.width), th: Math.round(tube.height), btnB: Math.round(button.bottom), hit: Boolean(go && hit && (hit === go || go.contains(hit))) };
          });
          table.push({ item: `灵签 ${width}`, value: `筒${lots.tw}×${lots.th} 按钮底${lots.btnB}/${height} 点中${lots.hit}` });
          if (lots.th < 250 || lots.th > 310) problems.push(`筒高 ${width} ${lots.th}`);
          if (lots.btnB > height - 16 || !lots.hit) problems.push(`摇签出屏 ${width} ${lots.btnB}`);
        }

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/bazi`, { waitUntil: 'networkidle0' });
        await new Promise((resolve) => setTimeout(resolve, 900));
        const bazi = await page.evaluate(() => {
          const gods = document.querySelector('.god-card');
          const ring = document.querySelector('.energy-ring')?.getBoundingClientRect();
          return {
            pageH: document.documentElement.scrollHeight,
            nums: gods ? (gods.textContent?.match(/\d/g) || []).length : 0,
            ringY: ring ? Math.round(ring.top) : -1,
          };
        });
        table.push({ item: '八字', value: `页高${bazi.pageH} 数字${bazi.nums} 环y=${bazi.ringY}` });
        if (bazi.pageH > 3600) problems.push(`八字过长 ${bazi.pageH}`);
        if (bazi.nums < 1) problems.push('十神无数字');
        if (bazi.ringY < 0 || bazi.ringY > 860) problems.push(`环不在首屏 ${bazi.ringY}`);

        await page.goto(`http://127.0.0.1:${port}/quiet`, { waitUntil: 'networkidle0' });
        const quiet = await page.evaluate(() => {
          const button = [...document.querySelectorAll('button')].find((node) => node.textContent?.includes('开始'))!.getBoundingClientRect();
          return Math.round(button.bottom);
        });
        table.push({ item: '心斋 1440', value: `开始底${quiet}` });
        if (quiet > 884) problems.push(`心斋 ${quiet}`);

        await page.goto(`http://127.0.0.1:${port}/almanac`, { waitUntil: 'networkidle0' });
        const almanac = await page.evaluate(() => Math.round(document.querySelector('.almanac-tri')!.getBoundingClientRect().top));
        table.push({ item: '黄历三卡', value: `y=${almanac}` });
        if (almanac > 860) problems.push(`黄历三卡 ${almanac}`);

        writeFileSync('/tmp/retest-audit.json', JSON.stringify({ table, problems }, null, 2));
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
