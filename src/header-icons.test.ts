import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('页头图标', () => {
  it.skipIf(!chrome)('心斋与档案无方框，有名称，悬停出提示', async () => {
    const port = 47541;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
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
        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
        const audit = await page.evaluate(() => {
          const read = (sel: string) => {
            const node = document.querySelector(sel);
            if (!(node instanceof HTMLElement)) return null;
            const style = getComputedStyle(node);
            const box = node.getBoundingClientRect();
            const mark = node.querySelector('svg')?.getBoundingClientRect();
            return {
              border: style.borderTopWidth,
              background: style.backgroundColor,
              image: style.backgroundImage,
              title: node.getAttribute('title'),
              label: node.getAttribute('aria-label'),
              size: mark ? Math.round(mark.width) : 0,
              mid: mark ? (mark.top + mark.bottom) / 2 : 0,
              top: box.top,
            };
          };
          return { quiet: read('.quiet-btn'), file: read('.icon-btn') };
        });
        expect(audit.quiet?.border).toBe('0px');
        expect(audit.file?.border).toBe('0px');
        expect(audit.quiet?.background).toBe('rgba(0, 0, 0, 0)');
        expect(audit.file?.background).toBe('rgba(0, 0, 0, 0)');
        expect(audit.quiet?.image).toBe('none');
        expect(audit.file?.image).toBe('none');
        expect(audit.quiet?.title).toBe('心斋');
        expect(audit.file?.title).toBe('档案');
        expect(audit.quiet?.label).toBe('心斋');
        expect(audit.file?.label).toBe('档案');
        expect(audit.quiet?.size).toBeGreaterThanOrEqual(24);
        expect(audit.quiet?.size).toBeLessThanOrEqual(28);
        expect(audit.file?.size).toBeGreaterThanOrEqual(24);
        expect(audit.file?.size).toBeLessThanOrEqual(28);
        expect(Math.abs((audit.quiet?.mid ?? 0) - (audit.file?.mid ?? 0))).toBeLessThanOrEqual(1);
        await page.screenshot({ path: '/tmp/kx-shots/head-icons.png', clip: { x: 980, y: 0, width: 460, height: 120 } });
        await page.hover('.quiet-btn');
        await new Promise((resolve) => setTimeout(resolve, 200));
        const tip = await page.$eval('.quiet-btn .tip', (node) => getComputedStyle(node).opacity);
        expect(Number(tip)).toBeGreaterThanOrEqual(0.9);
        await page.screenshot({ path: '/tmp/kx-shots/head-icons-hover.png', clip: { x: 980, y: 0, width: 460, height: 160 } });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 60000);
});
