import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('黄历下半', () => {
  it.skipIf(!chrome)('三卡等高同行', async () => {
    const port = 47591;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/almanac`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/almanac`, { waitUntil: 'networkidle0' });
        const audit = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.almanac-tri > article')];
          const boxes = cards.map((node) => node.getBoundingClientRect());
          const top = boxes[0]?.top ?? 0;
          const height = boxes[0]?.height ?? 0;
          const cell = document.querySelector('.almanac-page .table td');
          const head = document.querySelector('.almanac-page .table th');
          return {
            n: cards.length,
            tops: boxes.map((box) => Math.abs(box.top - top)),
            heights: boxes.map((box) => Math.abs(box.height - height)),
            h: height,
            row: cell ? cell.getBoundingClientRect().height : 0,
            font: cell ? parseFloat(getComputedStyle(cell).fontSize) : 0,
            head: head ? getComputedStyle(head).color : '',
          };
        });
        expect(audit.n).toBe(3);
        expect(Math.max(...audit.tops)).toBeLessThanOrEqual(1);
        expect(Math.max(...audit.heights)).toBeLessThanOrEqual(1);
        expect(audit.h).toBeGreaterThanOrEqual(180);
        expect(audit.h).toBeLessThanOrEqual(200);
        expect(audit.row).toBeLessThanOrEqual(36);
        expect(audit.font).toBeGreaterThanOrEqual(13);
        await page.evaluate(() => document.querySelector('.almanac-tri')?.scrollIntoView({ block: 'center' }));
        await page.screenshot({ path: '/tmp/kx-shots/almanac-tri.png' });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 60000);
});
