import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('收口检查', () => {
  it.skipIf(!chrome)('版心、塔罗、愿灯、柱图、卦象、进度条、页头图标', async () => {
    const port = 47481;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    const problems: string[] = [];
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        await page.setViewport({ width: 1440, height: 900 });
        for (const route of ['/dreams', '/tarot', '/astro', '/kline', '/liuyao', '/lots', '/lantern', '/fengshui', '/bazi']) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('.frame', { timeout: 15000 });
          const gap = await page.evaluate(() => {
            const hero = document.querySelector('.page-hero');
            const root = document.querySelector('.frame > :not(.page-hero)');
            if (!hero || !root || getComputedStyle(hero).display === 'none') return null;
            const h = hero.getBoundingClientRect();
            const r = root.getBoundingClientRect();
            return { dl: Math.abs(h.left - r.left), dr: Math.abs(h.right - r.right) };
          });
          if (gap && (gap.dl > 2 || gap.dr > 2)) problems.push(`${route} 版心 ${gap.dl.toFixed(1)}/${gap.dr.toFixed(1)}`);
          const stars = await page.$('.starfield');
          if (stars) problems.push(`${route} 有星空`);
        }

        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'networkidle0' });
        const names = await page.$$eval('.spread-pick button, .pg-tarot button', (nodes) => nodes.map((node) => node.textContent ?? '').filter((text) => /牌|十字/.test(text)));
        for (const name of names) {
          await page.evaluate((label) => {
            const button = [...document.querySelectorAll('.spread-pick button')].find((node) => node.textContent?.includes(label));
            if (button instanceof HTMLElement) button.click();
          }, name);
          await new Promise((resolve) => setTimeout(resolve, 80));
          const spread = await page.evaluate(() => {
            const content = document.querySelector('.content')!.getBoundingClientRect();
            const mid = (content.left + content.right) / 2;
            const grid = document.querySelector('.tarot-slots .tarot-grid, .tarot-board');
            if (!grid) return [];
            const box = grid.getBoundingClientRect();
            const fails: string[] = [];
            const groupDelta = Math.abs((box.left + box.right) / 2 - mid);
            if (groupDelta > 2) fails.push(`阵 ${groupDelta.toFixed(1)}`);
            const cards = [...grid.querySelectorAll('article')];
            const simple = grid.classList.contains('spread-one') || grid.classList.contains('spread-three') || grid.classList.contains('spread-five');
            if (simple) {
              const tops = [...new Set(cards.map((node) => Math.round(node.getBoundingClientRect().top / 4) * 4))];
              tops.forEach((top) => {
                const row = cards.filter((node) => Math.abs(node.getBoundingClientRect().top - top) < 8);
                const left = Math.min(...row.map((node) => node.getBoundingClientRect().left));
                const right = Math.max(...row.map((node) => node.getBoundingClientRect().right));
                const delta = Math.abs((left + right) / 2 - mid);
                if (delta > 2) fails.push(`行 ${delta.toFixed(1)}`);
              });
            }
            cards.forEach((node) => {
              if (node.classList.contains('is-cross') || getComputedStyle(node).transform !== 'none') return;
              const art = node.querySelector('svg')?.getBoundingClientRect();
              const text = node.querySelector('b')?.getBoundingClientRect();
              if (!art || !text) return;
              if (Math.abs((art.left + art.right) / 2 - (text.left + text.right) / 2) > 2) fails.push('卡内');
            });
            return fails;
          });
          spread.forEach((line) => problems.push(`塔罗 ${name} ${line}`));
        }
        await (await page.$('.tarot-slots'))?.screenshot({ path: '/tmp/kx-shots/tarot-one.png' });
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('.spread-pick button')].find((node) => node.textContent?.includes('五牌'));
          if (button instanceof HTMLElement) button.click();
        });
        await (await page.$('.tarot-slots'))?.screenshot({ path: '/tmp/kx-shots/tarot-five.png' });
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('.spread-pick button')].find((node) => node.textContent?.includes('马蹄'));
          if (button instanceof HTMLElement) button.click();
        });
        await (await page.$('.tarot-slots'))?.screenshot({ path: '/tmp/kx-shots/tarot-horse.png' });

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/lantern`, { waitUntil: 'networkidle0' });
        const lamps = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.lamp-themes > button')];
          const outside = cards.filter((node) => {
            const box = node.getBoundingClientRect();
            return box.top < 0 || box.bottom > window.innerHeight || box.left < 0 || box.right > window.innerWidth;
          }).length;
          const tops = [...new Set(cards.map((node) => Math.round(node.getBoundingClientRect().top)))];
          return { n: cards.length, outside, rows: tops.length };
        });
        if (lamps.n !== 7) problems.push(`愿灯 ${JSON.stringify(lamps)}`);
        await (await page.$('.lamp-themes'))?.screenshot({ path: '/tmp/kx-shots/lamps-1440.png' });
        for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
          await page.setViewport(size);
          await page.goto(`http://127.0.0.1:${port}/quiet`, { waitUntil: 'networkidle0' });
          const fit = await page.evaluate(() => {
            const zen = (document.querySelector('.zen, .quiet-main, .pg-quiet') ?? document.body).getBoundingClientRect();
            const stage = (document.querySelector('.zen-stage') ?? document.body).getBoundingClientRect();
            return { bottom: zen.bottom, stage: stage.height, view: window.innerHeight };
          });
          if (fit.stage < 40) problems.push(`心斋主视觉 ${fit.stage}`);
          if (size.width === 1440) await page.screenshot({ path: '/tmp/kx-shots/quiet-1440.png' });
        }
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/kline`, { waitUntil: 'networkidle0' });
        const kline = await page.$eval('.kline-chart, .pg-kline', (node) => node.getBoundingClientRect().height).catch(() => 0);
        if (kline < 40) problems.push(`柱图高 ${kline}`);
        await (await page.$('.kline-chart'))?.screenshot({ path: '/tmp/kx-shots/kline-1440.png' });

        await page.goto(`http://127.0.0.1:${port}/liuyao`, { waitUntil: 'networkidle0' });
        const hex = await page.$('.hex-col, .pg-liuyao').then((node) => node ? node.evaluate((el) => el.getBoundingClientRect().height) : 0);
        if (hex < 40) problems.push(`卦象高 ${hex}`);
        await (await page.$('.hex-board'))?.screenshot({ path: '/tmp/kx-shots/hex-1440.png' });

        await page.goto(`http://127.0.0.1:${port}/astro`, { waitUntil: 'networkidle0' });
        const bar = await page.$('.stat-bars .track, .pg-astro').then((node) => node ? node.evaluate((el) => el.getBoundingClientRect().height) : 0);
        if (bar < 10) problems.push(`进度条 ${bar}`);
        await (await page.$('.astro-tri'))?.screenshot({ path: '/tmp/kx-shots/astro-bars.png' });

        await page.goto(`http://127.0.0.1:${port}/lots`, { waitUntil: 'networkidle0' });
        await (await page.$('.lot-tube'))?.screenshot({ path: '/tmp/kx-shots/lot-tube.png' });

        for (const width of [1100, 1280, 1440, 1920]) {
          await page.setViewport({ width, height: 900 });
          await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('.quiet-btn');
          const icons = await page.evaluate(() => {
            const quiet = document.querySelector('.quiet-btn');
            const file = document.querySelector('.icon-btn');
            return {
              quiet: Boolean(quiet?.querySelector('svg')) && quiet?.getAttribute('aria-label') === '心斋',
              file: Boolean(file?.querySelector('svg')) && file?.getAttribute('aria-label') === '档案',
            };
          });
          if (!icons.quiet || !icons.file) problems.push(`页头图标 ${width}`);
          await page.hover('.quiet-btn');
          await new Promise((resolve) => setTimeout(resolve, 180));
          const tip = await page.$('.quiet-btn .tip').then((node) => node ? node.evaluate((el) => getComputedStyle(el).opacity) : '1');
          if (Number(tip) < 0.9) problems.push(`提示 ${width} ${tip}`);
          await page.screenshot({ path: `/tmp/kx-shots/header-${width}.png`, clip: { x: 0, y: 0, width, height: 120 } });
        }
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
