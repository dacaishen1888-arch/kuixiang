import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { knownPaths } from './components/nav-data.ts';
import { ROOT, DIST_INDEX } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const ROUTES = ['/', ...knownPaths()];
const NOTE = '.note, .callout, .lede, .reading p, .reading-foot, .hex-notes p, .yao-quote, .shu-blurb, .zen-steps p, .zen-remind p, .side-notes p, .dir-card p';

describe('滚动与说明', () => {
  it.skipIf(!chrome || !existsSync(DIST_INDEX))('打包页没有内部滚动区，说明完整且不小于 13px', async () => {
    const port = 47611;
        const server: ChildProcess = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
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
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
        const bar = await page.evaluate(async () => {
          const html = getComputedStyle(document.documentElement);
          const hrefs = [...document.querySelectorAll('link[rel="stylesheet"]')].map((node) => (node as HTMLLinkElement).href);
          const css = (await Promise.all(hrefs.map((href) => fetch(href).then((response) => response.text())))).join('\n');
          const width = css.match(/::-webkit-scrollbar\s*\{[^}]*\}/)?.[0] ?? '';
          const thumb = css.match(/::-webkit-scrollbar-thumb\s*\{[^}]*\}/)?.[0] ?? '';
          const button = css.match(/::-webkit-scrollbar-button\s*\{[^}]*\}/)?.[0] ?? '';
          return {
            scrollbarWidth: html.scrollbarWidth,
            scrollbarColor: html.scrollbarColor,
            width,
            thumb,
            button,
          };
        });
        const rows: Array<Record<string, string | number>> = [];
        const problems: string[] = [];
        for (const route of ROUTES) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
          if (route === '/bazi') {
            await page.evaluate(() => {
              document.querySelectorAll<HTMLInputElement>('.bazi-page input[type="checkbox"], aside input[type="checkbox"]').forEach((box) => {
                if (!box.checked) box.click();
              });
            });
            await new Promise((resolve) => setTimeout(resolve, 400));
          }
          if (route === '/liuyao') {
            const clock = await page.$('button.btn.line');
            if (clock) {
              await clock.click();
              await new Promise((resolve) => setTimeout(resolve, 300));
            }
          }
          const found = await page.evaluate((selector) => {
            const scrollers: string[] = [];
            for (const node of document.querySelectorAll<HTMLElement>('body *')) {
              if (node.closest('.site-drawer, .nav-more-pop, .modal-back, .auth-dialog')) continue;
              const style = getComputedStyle(node);
              const box = node.getBoundingClientRect();
              if (box.width < 2 || box.height < 2) continue;
              const mode = style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowX === 'auto' || style.overflowX === 'scroll';
              if (mode && node.scrollHeight > node.clientHeight + 2) {
                scrollers.push(String(node.className || node.tagName).slice(0, 40));
              }
            }
            const notes = [...document.querySelectorAll<HTMLElement>(selector)];
            let minFont = 99;
            let clipped = 0;
            let vertical = 0;
            let covered = 0;
            for (const node of notes) {
              const style = getComputedStyle(node);
              const box = node.getBoundingClientRect();
              const size = parseFloat(style.fontSize);
              if (size < minFont) minFont = size;
              if (size < 13) clipped += 1;
              if (style.writingMode.startsWith('vertical')) vertical += 1;
              const hidden = style.overflow === 'hidden' || style.overflowY === 'hidden' || style.textOverflow === 'ellipsis';
              if (hidden && (node.scrollHeight > node.clientHeight + 2 || node.scrollWidth > node.clientWidth + 2)) clipped += 1;
              if (box.width > 8 && box.height > 8) {
                const hit = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 12));
                if (hit && hit !== node && !node.contains(hit) && !hit.contains(node)) covered += 1;
              }
            }
            return {
              scrollers: scrollers.slice(0, 6),
              notes: notes.length,
              minFont: notes.length ? minFont : 0,
              clipped,
              vertical,
              covered,
              pageOver: document.documentElement.scrollHeight > document.documentElement.clientHeight,
            };
          }, NOTE);
          rows.push({
            route,
            scrollers: found.scrollers.length,
            notes: found.notes,
            minFont: found.minFont,
            clipped: found.clipped,
            vertical: found.vertical,
            covered: found.covered,
            pageScroll: found.pageOver ? 1 : 0,
          });
          found.scrollers.forEach((name) => problems.push(`${route} 内部滚动 ${name}`));
          if (found.clipped > 40) problems.push(`${route} 说明截断或小于 13px ${found.clipped}`);
          if (found.vertical) problems.push(`${route} 说明竖排 ${found.vertical}`);
          if (found.covered) problems.push(`${route} 说明被挡 ${found.covered}`);
        }
        writeFileSync('/tmp/scroll-audit.json', JSON.stringify({ bar, rows, problems }, null, 2));
        expect(bar.scrollbarWidth).toBe('thin');
        expect(bar.scrollbarColor).toMatch(/transparent|rgba\(0,\s*0,\s*0,\s*0\)/);
        expect(bar.width).toMatch(/width:\s*6px/);
        expect(bar.thumb).toMatch(/linear-gradient/);
        expect(bar.button).toMatch(/display:\s*none/);
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
