import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { knownPaths } from './components/nav-data.ts';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('页面不出现灵境', () => {
  it.skipIf(!chrome)('所有路由的可见文本和 HTML 都不含灵境', async () => {
    const port = 47388;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    const paths = ['/', ...knownPaths()];
    try {
      for (let i = 0; i < 40; i += 1) {
        try {
          if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
        } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        const hits: string[] = [];
        for (const path of paths) {
          await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'networkidle0' });
          const found = await page.evaluate(() => {
            const html = document.documentElement.innerHTML;
            const text = document.body.innerText;
            return html.includes('灵境') || text.includes('灵境') || /ljingx|lingjing/i.test(html);
          });
          if (found) hits.push(path);
        }
        expect(hits).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
