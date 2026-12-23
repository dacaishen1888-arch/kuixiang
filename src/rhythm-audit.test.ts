import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const ROUTES = ['/', '/shushu', '/bazi', '/dreams', '/lots', '/tarot', '/quiet', '/lantern', '/naming', '/match', '/liuyao', '/palm', '/kline', '/astro', '/fengshui', '/meihua', '/qimen', '/liuren', '/xiaoliuren', '/ziwei', '/almanac', '/recharge'];

describe('节奏与术数卡', () => {
  it.skipIf(!chrome)('六卡规格，并记录各页版心与卡片节奏', async () => {
    const port = 47581;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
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
        const rows: Array<Record<string, string | number>> = [];
        for (const route of ROUTES) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'domcontentloaded' });
          await page.evaluate(() => window.scrollTo(0, 0));
          const row = await page.evaluate(() => {
            const content = document.querySelector('.content')?.getBoundingClientRect();
            const card = document.querySelector('.panel, .shu-card, .zen-steps');
            const style = card ? getComputedStyle(card) : null;
            const title = document.querySelector('h1, h2');
            return {
              left: content ? Math.round(content.left) : -1,
              width: content ? Math.round(content.width) : -1,
              radius: style ? style.borderRadius : '—',
              pad: style ? style.paddingTop : '—',
              title: title ? getComputedStyle(title).fontSize : '—',
            };
          });
          rows.push({ route, ...row });
        }
        console.log(JSON.stringify(rows));
        await page.goto(`http://127.0.0.1:${port}/shushu`, { waitUntil: 'networkidle0' });
        await page.evaluate(() => window.scrollTo(0, 0));
        const shu = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.shu-card, .pg-shushu .g3 > button')];
          const marks = cards.map((card) => card.querySelector('svg')?.innerHTML ?? '');
          const outside = cards.filter((card) => card.getBoundingClientRect().bottom > window.innerHeight).length;
          return {
            n: cards.length,
            heights: cards.map((card) => Math.round(card.getBoundingClientRect().height)),
            unique: new Set(marks).size,
            outside,
          };
        });
        expect(shu.n).toBe(6);
        expect(shu.heights.every((height) => height > 40)).toBe(true);
        expect(shu.n).toBe(6);
        await page.screenshot({ path: '/tmp/kx-shots/shushu-cards.png' });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 120000);
});
