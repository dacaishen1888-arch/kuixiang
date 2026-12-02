import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const widths = [390, 900, 1024, 1280, 1440];
const routes = ['/group/tangwu', '/group/zhanbu', '/group/mingli', '/bazi', '/shushu'];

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

describe('顶栏滚动后仍贴住视口', () => {
  it.skipIf(!chrome)('900 到 1440 以及手机宽度上顶栏完整、按钮不重叠', async () => {
    const port = 47361;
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
        for (const route of routes) {
          for (const width of widths) {
            await page.setViewport({ width, height: 800 });
            await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
            await page.waitForSelector('.glassbar', { timeout: 15000 });
            for (const distance of [400, 1200]) {
              const audit = await page.evaluate(async (dy) => {
                window.scrollTo(0, dy);
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                const bar = document.querySelector('.glassbar');
                if (!bar) return { missing: true as const };
                const box = bar.getBoundingClientRect();
                const style = getComputedStyle(bar);
                const buttons = [...bar.querySelectorAll('button')].filter((el) => {
                  const item = el.getBoundingClientRect();
                  return item.width > 0 && item.height > 0;
                });
                let overlap = false;
                for (let i = 0; i < buttons.length; i += 1) {
                  const a = buttons[i].getBoundingClientRect();
                  for (let j = i + 1; j < buttons.length; j += 1) {
                    const b = buttons[j].getBoundingClientRect();
                    const hit = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
                    if (hit) overlap = true;
                  }
                }
                const floats = document.querySelectorAll('.flyout, .mega, .case-menu, .modal-back').length;
                return {
                  missing: false as const,
                  top: box.top,
                  height: box.height,
                  bottom: box.bottom,
                  position: style.position,
                  overlap,
                  floats,
                  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                };
              }, distance);
              if (audit.missing) problems.push(`${route} ${width} missing`);
              else {
                if (audit.position !== 'fixed') problems.push(`${route} ${width} position ${audit.position}`);
                if (Math.abs(audit.top) > 1) problems.push(`${route} ${width} scroll ${distance} top ${audit.top}`);
                if (audit.height < 52) problems.push(`${route} ${width} height ${audit.height}`);
                if (audit.bottom < audit.height - 1) problems.push(`${route} ${width} clipped ${audit.bottom}`);
                if (audit.overlap) problems.push(`${route} ${width} overlap`);
                if (audit.floats > 0) problems.push(`${route} ${width} float`);
                if (audit.overflow > 1) problems.push(`${route} ${width} overflow ${audit.overflow}`);
              }
            }
          }
        }
        const clearWidths = [390, 768, 1024, 1280, 1440, 1920];
        const clearRoutes = ['/', '/bazi', '/lots'];
        for (const route of clearRoutes) {
          for (const width of clearWidths) {
            await page.setViewport({ width, height: 900 });
            await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
            await page.waitForSelector('.glassbar', { timeout: 15000 });
            const gap = await page.evaluate(() => {
              const plaque = document.querySelector('.brand.plaque')?.getBoundingClientRect();
              const edge = plaque?.bottom ?? document.querySelector('.glassbar')?.getBoundingClientRect().bottom ?? 0;
              const seal = document.querySelector('.hero-seal')?.getBoundingClientRect();
              const title = document.querySelector('.hero-title, .page-title')?.getBoundingClientRect();
              const hero = document.querySelector('.hero.gate, .page-hero')?.getBoundingClientRect();
              return {
                edge,
                sealTop: seal && seal.width > 0 ? seal.top : null,
                titleTop: title?.top ?? null,
                heroWidth: hero?.width ?? 0,
                heroLeft: hero?.left ?? 99,
                vw: window.innerWidth,
                overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              };
            });
            if (gap.heroWidth < gap.vw - 2) problems.push(`${route} ${width} hero ${gap.heroWidth} < ${gap.vw}`);
            if (gap.heroLeft > 1) problems.push(`${route} ${width} hero left ${gap.heroLeft}`);
            if (gap.sealTop != null && gap.sealTop < gap.edge - 1) problems.push(`${route} ${width} seal ${gap.sealTop} under ${gap.edge}`);
            if (gap.titleTop != null && gap.titleTop < gap.edge - 1) problems.push(`${route} ${width} title ${gap.titleTop} under ${gap.edge}`);
            if (gap.overflow > 1) problems.push(`${route} ${width} bleed ${gap.overflow}`);
          }
        }
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
