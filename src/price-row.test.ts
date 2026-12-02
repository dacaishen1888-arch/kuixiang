import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('价格档一行四卡', () => {
  it.skipIf(!chrome)('1440 下四卡同一行、顶边齐、相对版心居中', async () => {
    const port = 47501;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/lantern`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/lantern`, { waitUntil: 'networkidle0' });
        await page.waitForSelector('.duration-cards button');
        const audit = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.duration-cards > button')];
          const content = document.querySelector('.content')!.getBoundingClientRect();
          const mid = (content.left + content.right) / 2;
          const boxes = cards.map((node) => node.getBoundingClientRect());
          const top = Math.min(...boxes.map((box) => box.top));
          const left = Math.min(...boxes.map((box) => box.left));
          const right = Math.max(...boxes.map((box) => box.right));
          return {
            n: cards.length,
            tops: Math.max(...boxes.map((box) => Math.abs(box.top - top))),
            center: Math.abs((left + right) / 2 - mid),
            tall: boxes.some((box) => box.height > 88),
            width: Math.abs(boxes[0].width - boxes[3].width),
          };
        });
        await (await page.$('.duration-cards'))?.screenshot({ path: '/tmp/kx-shots/prices-1440.png' });
        expect(audit.n).toBe(4);
        expect(audit.tops).toBeLessThanOrEqual(1);
        expect(audit.center).toBeLessThanOrEqual(2);
        expect(audit.tall).toBe(false);
        expect(audit.width).toBeLessThanOrEqual(2);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 90000);
});
