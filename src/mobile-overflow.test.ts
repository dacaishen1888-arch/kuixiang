import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const pages = ['desk', 'bazi', 'ziwei', 'astro', 'match', 'kline', 'liuyao', 'meihua', 'qimen', 'liuren', 'xiaoliuren', 'lots', 'tarot', 'lenormand', 'dreams', 'almanac', 'zheri', 'fengshui', 'naming'];

async function waitFor(url: string) {
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* server still booting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('preview did not start');
}

describe('390 像素没有横向溢出', () => {
  it.skipIf(!chrome)('每一页都收在屏幕里，输入至少 16px / 44px', async () => {
    const port = 47329;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    try {
      await waitFor(`http://127.0.0.1:${port}/`);
      const browser = await puppeteer.launch({
        executablePath: chrome,
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
      try {
        const page = await browser.newPage();
        await page.setViewport({ width: 390, height: 844 });
        const problems: string[] = [];
        for (const hash of pages) {
          await page.goto(`http://127.0.0.1:${port}/#${hash}`, { waitUntil: 'networkidle0' });
          const audit = await page.evaluate(() => {
            const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
            const fields = [...document.querySelectorAll('input, select, textarea')].filter((el) => {
              if (el instanceof HTMLInputElement && ['checkbox', 'radio', 'range', 'file', 'hidden'].includes(el.type)) return false;
              const box = el.getBoundingClientRect();
              return box.width > 0 && box.height > 0;
            });
            const small = fields.filter((el) => {
              const style = getComputedStyle(el);
              return parseFloat(style.fontSize) < 16 || el.getBoundingClientRect().height < 44;
            }).length;
            const tabbar = document.querySelector('.tabbar');
            const tabOn = tabbar ? getComputedStyle(tabbar).display !== 'none' : false;
            return { overflow, small, tabOn, fields: fields.length };
          });
          if (audit.overflow > 1) problems.push(`${hash} overflow ${audit.overflow}`);
          if (!audit.tabOn) problems.push(`${hash} tabbar hidden`);
          if (audit.small > 0) problems.push(`${hash} small inputs ${audit.small}`);
        }
        await page.goto('http://127.0.0.1:47329/#desk', { waitUntil: 'networkidle0' });
        await page.click('.menu-toggle');
        const drawer = await page.evaluate(() => ({
          open: Boolean(document.querySelector('.drawer')),
          locked: document.body.classList.contains('nav-lock'),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }));
        expect(drawer.open).toBe(true);
        expect(drawer.locked).toBe(true);
        expect(drawer.overflow).toBeLessThanOrEqual(1);
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 120000);
});
