import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const routes = ['/bazi', '/tarot', '/dreams', '/naming', '/palm', '/match', '/fengshui', '/astro', '/kline', '/quiet', '/lantern', '/lots'];

describe('页头与版心同宽', () => {
  it.skipIf(!chrome)('1440 下页头宽度与内容容器相差不超过 2px', async () => {
    const port = 47384;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    try {
      for (let i = 0; i < 40; i += 1) {
        try {
          if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
        } catch { /* booting */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1440, height: 900 });
        const problems: string[] = [];
        for (const route of routes) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
          const gap = await page.evaluate(() => {
            const hero = document.querySelector('.page-hero');
            const content = document.querySelector('.content');
            if (!hero || !content || getComputedStyle(hero).display === 'none') return null;
            const h = hero.getBoundingClientRect();
            const c = content.getBoundingClientRect();
            return { dw: Math.abs(h.width - c.width), dl: Math.abs(h.left - c.left) };
          });
          if (gap && (gap.dw > 2 || gap.dl > 2)) problems.push(`${route} width ${gap.dw.toFixed(1)} left ${gap.dl.toFixed(1)}`);
        }
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 120000);
});
