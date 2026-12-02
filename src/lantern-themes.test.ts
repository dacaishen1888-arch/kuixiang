import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const NAMES = ['平安', '长寿', '智慧', '姻缘', '财福', '家宅', '事业'];

describe('祈福愿灯', () => {
  it.skipIf(!chrome)('无方框，愿名在灯体内，3+3+1 居中', async () => {
    const port = 47551;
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
        const audit = await page.evaluate(() => {
          const buttons = [...document.querySelectorAll('.lamp-themes > button')];
          const group = document.querySelector('.lamp-themes')!.getBoundingClientRect();
          const mid = (group.left + group.right) / 2;
          const rows = new Map<number, Element[]>();
          buttons.forEach((node) => {
            const top = Math.round(node.getBoundingClientRect().top);
            const key = [...rows.keys()].find((item) => Math.abs(item - top) < 4) ?? top;
            rows.set(key, [...(rows.get(key) ?? []), node]);
          });
          const grouped = [...rows.values()];
          const last = grouped[grouped.length - 1] ?? [];
          const lastBox = last.map((node) => node.getBoundingClientRect());
          const lastMid = lastBox.length ? (Math.min(...lastBox.map((box) => box.left)) + Math.max(...lastBox.map((box) => box.right))) / 2 : 0;
          return {
            n: buttons.length,
            rows: grouped.map((row) => row.length),
            center: Math.abs(lastMid - mid),
            bare: buttons.map((node) => {
              const style = getComputedStyle(node);
              const lamp = node.querySelector('.wish-lantern');
              const outsideName = [...node.children].some((child) => child.tagName !== 'svg' && child.tagName !== 'SMALL' && (child.textContent ?? '').trim().length > 0);
              return {
                border: style.borderTopWidth,
                background: style.backgroundColor,
                image: style.backgroundImage,
                inLamp: lamp?.textContent?.replace(/\s/g, '') ?? '',
                outsideName,
                width: lamp?.getBoundingClientRect().width ?? 0,
              };
            }),
          };
        });
        expect(audit.n).toBe(7);
        expect(audit.rows).toEqual([3, 3, 1]);
        expect(audit.center).toBeLessThanOrEqual(2);
        audit.bare.forEach((item, index) => {
          expect(item.border, NAMES[index]).toBe('0px');
          expect(item.background, NAMES[index]).toBe('rgba(0, 0, 0, 0)');
          expect(item.image, NAMES[index]).toBe('none');
          expect(item.inLamp, NAMES[index]).toContain(NAMES[index]);
          expect(item.outsideName, NAMES[index]).toBe(false);
          expect(item.width, NAMES[index]).toBeGreaterThanOrEqual(80);
          expect(item.width, NAMES[index]).toBeLessThanOrEqual(96);
        });
        await (await page.$('.lamp-themes'))?.screenshot({ path: '/tmp/kx-shots/wish-lamps.png' });
        await page.click('.lamp-themes > button:nth-child(4)');
        await (await page.$('.lamp-themes'))?.screenshot({ path: '/tmp/kx-shots/wish-lamps-on.png' });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 60000);
});
