import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('心斋五步', () => {
  it.skipIf(!chrome)('首屏有呼吸圆和开始，其下五步与练习提醒', async () => {
    const port = 47571;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/quiet`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/quiet`, { waitUntil: 'networkidle0' });
        await page.evaluate(() => window.scrollTo(0, 0));
        const audit = await page.evaluate(() => {
          const stage = document.querySelector('.zen-stage')!.getBoundingClientRect();
          const start = [...document.querySelectorAll('.zen-actions button')].find((node) => node.textContent?.includes('开始'))!.getBoundingClientRect();
          const steps = [...document.querySelectorAll('.zen-steps li')];
          const remind = document.querySelector('.zen-remind')!.getBoundingClientRect();
          const content = document.querySelector('.frame')!.getBoundingClientRect();
          const stepsBox = document.querySelector('.zen-steps')!.getBoundingClientRect();
          return {
            stageBottom: stage.bottom,
            startBottom: start.bottom,
            view: window.innerHeight,
            steps: steps.length,
            stepsBelow: steps[0].getBoundingClientRect().top > stage.bottom,
            remindH: remind.height,
            remindBelow: remind.top >= steps[steps.length - 1].getBoundingClientRect().bottom - 2,
            edge: Math.max(Math.abs(stepsBox.left - content.left), Math.abs(stepsBox.right - content.right), Math.abs(remind.left - content.left), Math.abs(remind.right - content.right)),
          };
        });
        expect(audit.stageBottom).toBeLessThanOrEqual(audit.view);
        expect(audit.startBottom).toBeLessThanOrEqual(audit.view);
        expect(audit.steps).toBe(5);
        expect(audit.stepsBelow).toBe(true);
        expect(audit.remindH).toBeLessThanOrEqual(120);
        expect(audit.remindBelow).toBe(true);
        expect(audit.edge).toBeLessThanOrEqual(2);
        await page.screenshot({ path: '/tmp/kx-shots/quiet-first.png' });
        await page.evaluate(() => document.querySelector('.zen-steps')?.scrollIntoView());
        await page.screenshot({ path: '/tmp/kx-shots/quiet-steps.png' });
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 60000);
});
