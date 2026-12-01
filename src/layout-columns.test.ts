import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const widths = [520, 555, 700, 900, 1024, 1440];

async function waitFor(url: string) {
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* booting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('preview did not start');
}

describe('八字栏在各宽度不吸附、不横溢', () => {
  it.skipIf(!chrome)('表单随页面滚走，900 以下改成一列', async () => {
    const port = 47347;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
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
        const problems: string[] = [];
        for (const width of widths) {
          await page.setViewport({ width, height: 800 });
          await page.goto(`http://127.0.0.1:${port}/#bazi`, { waitUntil: 'networkidle0' });
          await page.waitForSelector('.workbench', { timeout: 15000 });
          await page.evaluate(() => window.scrollTo(0, 0));
          const audit = await page.evaluate(async () => {
            const aside = document.querySelector('.workbench > aside');
            const bench = document.querySelector('.workbench');
            if (!aside || !bench) return { missing: true };
            const before = aside.getBoundingClientRect().top;
            window.scrollTo(0, 420);
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const after = aside.getBoundingClientRect().top;
            const columns = getComputedStyle(bench).gridTemplateColumns.split(' ').filter(Boolean);
            const sticky = [...document.querySelectorAll('.workbench *')].some((el) => {
              const pos = getComputedStyle(el).position;
              return pos === 'sticky' || pos === 'fixed';
            });
            return {
              missing: false,
              columns: columns.length,
              delta: before - after,
              overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              sticky,
              order: aside.compareDocumentPosition(document.getElementById('result')!) & Node.DOCUMENT_POSITION_FOLLOWING,
            };
          });
          if (audit.missing || audit.delta == null || audit.overflow == null || audit.columns == null) {
            problems.push(`${width} missing workbench`);
          } else {
            if (audit.delta < 200) problems.push(`${width} form did not scroll away (${audit.delta})`);
            if (audit.overflow > 1) problems.push(`${width} overflow ${audit.overflow}`);
            if (audit.sticky) problems.push(`${width} sticky descendant`);
            if (!audit.order) problems.push(`${width} result is not below the form in the document`);
            if (width <= 900 && audit.columns !== 1) problems.push(`${width} columns ${audit.columns}`);
            if (width >= 1024 && audit.columns < 2) problems.push(`${width} expected two columns, got ${audit.columns}`);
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
