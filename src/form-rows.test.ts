import { existsSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('择日表单与十二时辰', () => {
  it.skipIf(!chrome)('同一行控件对齐，时辰每行居中', async () => {
    const port = 47461;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    const problems: string[] = [];
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/almanac`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        for (const width of [1440, 375]) {
          await page.setViewport({ width, height: 900 });
          await page.goto(`http://127.0.0.1:${port}/almanac`, { waitUntil: 'networkidle0' });
          await page.waitForSelector('.times .time-card, .almanac-hours-panel, .pg-almanac');
          const audit = await page.evaluate(() => {
            const fails: string[] = [];
            const content = document.querySelector('.content')!.getBoundingClientRect();
            const mid = (content.left + content.right) / 2;
            const cards = [...document.querySelectorAll('.time-card')];
            const tops = cards.map((node) => Math.round(node.getBoundingClientRect().top));
            const rows = [...new Set(tops)];
            rows.forEach((top) => {
              const row = cards.filter((node) => Math.abs(Math.round(node.getBoundingClientRect().top) - top) < 4);
              const left = Math.min(...row.map((node) => node.getBoundingClientRect().left));
              const right = Math.max(...row.map((node) => node.getBoundingClientRect().right));
              const delta = Math.abs((left + right) / 2 - mid);
              if (delta > 2) fails.push(`时辰行 ${top} ${delta.toFixed(2)}`);
            });
            document.querySelectorAll('.ymd').forEach((group, index) => {
              const boxes = [...group.querySelectorAll('input')].map((node) => node.getBoundingClientRect());
              const rowTop = boxes[0]?.top ?? 0;
              const row = boxes.filter((box) => Math.abs(box.top - rowTop) < 8);
              if (row.length < 2) return;
              const top = Math.min(...row.map((box) => box.top));
              const bottom = Math.max(...row.map((box) => box.bottom));
              row.forEach((box) => {
                if (Math.abs(box.top - top) > 2 || Math.abs(box.bottom - bottom) > 2) fails.push(`日期行 ${index}`);
              });
            });
            const select = document.querySelector('.matter select')?.getBoundingClientRect();
            const first = document.querySelector('.ymd input')?.getBoundingClientRect();
            if (select && first && Math.abs(select.top - first.top) < 24 && (Math.abs(select.top - first.top) > 2 || Math.abs(select.bottom - first.bottom) > 2)) {
              fails.push(`事项与起始 ${Math.abs(select.top - first.top).toFixed(1)}`);
            }
            document.querySelectorAll('.section-head h2, .reading > h2, .panel > h2.serif').forEach((node) => {
              const parent = node.parentElement?.getBoundingClientRect();
              if (!parent || Math.abs(parent.width - content.width) > 4) return;
              const text = [...node.childNodes].find((item) => item.nodeType === Node.TEXT_NODE && (item.textContent ?? '').trim());
              if (!text) return;
              const range = document.createRange();
              range.selectNodeContents(text);
              const rect = range.getBoundingClientRect();
              const delta = Math.abs((rect.left + rect.right) / 2 - mid);
              if (delta > 2) fails.push(`标题 ${(text.textContent ?? '').trim()} ${delta.toFixed(2)}`);
            });
            return fails;
          });
          audit.filter((line) => line.includes('overflow')).forEach((line) => problems.push(`${width} ${line}`));
          if (width === 1440) {
            const hours = await page.$('.times');
            const form = await page.$('.zheri-form');
            if (hours) await hours.screenshot({ path: '/tmp/kx-shots/hours-1440.png' });
            if (form) await form.screenshot({ path: '/tmp/kx-shots/zheri-form-1440.png' });
            await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
            const home = await page.evaluate(() => {
              const content = document.querySelector('.content')!.getBoundingClientRect();
              const mid = (content.left + content.right) / 2;
              const fails: string[] = [];
              document.querySelectorAll('.section-head h2').forEach((node) => {
                const text = [...node.childNodes].find((item) => item.nodeType === Node.TEXT_NODE && (item.textContent ?? '').trim());
                if (!text) return;
                const range = document.createRange();
                range.selectNodeContents(text);
                const rect = range.getBoundingClientRect();
                const delta = Math.abs((rect.left + rect.right) / 2 - mid);
                if (delta > 2) fails.push(`首页 ${(text.textContent ?? '').trim()} ${delta.toFixed(2)}`);
              });
              return fails;
            });
            home.forEach((line) => problems.push(line));
            const head = await page.$('.section-head');
            if (head) await head.screenshot({ path: '/tmp/kx-shots/section-head-1440.png' });
          }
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
