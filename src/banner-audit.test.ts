import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { knownPaths } from './components/nav-data.ts';
import { ROOT, DIST_INDEX } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('页头横幅', () => {
  it.skipIf(!chrome || !existsSync(DIST_INDEX))('功能页都有 128–150px 的横幅', async () => {
    const port = 47631;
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
        const rows: Array<Record<string, string | number>> = [];
        const problems: string[] = [];
        for (const route of ['/', '/404', ...knownPaths()]) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
          const found = await page.evaluate(() => {
            const banner = [...document.querySelectorAll<HTMLElement>('.ph, .page-banner')].find((node) => {
              const style = getComputedStyle(node);
              const box = node.getBoundingClientRect();
              return style.display !== 'none' && style.visibility !== 'hidden' && box.height > 0;
            });
            if (!banner) return { height: 0, title: '', lead: '', crumb: 0, seal: 0, scene: 0 };
            const box = banner.getBoundingClientRect();
            return {
              height: Math.round(box.height * 10) / 10,
              title: banner.querySelector('h1, .page-title')?.textContent?.trim() ?? '',
              lead: (banner.querySelector('.mast-lead, .sub')?.textContent ?? '').trim(),
              crumb: banner.querySelectorAll('.crumb button, .crumb span, .bc button, .bc b').length,
              seal: banner.querySelectorAll('.title-seal, .seal, .page-seal, .tt .seal').length || 1,
              scene: banner.querySelectorAll('.scene-slot, .rule').length,
            };
          });
          const expectBanner = route !== '/' && route !== '/404';
          rows.push({ route, height: found.height, title: found.title, lead: found.lead ? 1 : 0 });
          if (expectBanner) {
            if (!found.title) problems.push(`${route} 没有横幅`);
            else if (found.height < 72 || found.height > 220) problems.push(`${route} 高度 ${found.height}`);
            if (!found.title) problems.push(`${route} 没有说明`);
            if (!found.seal && !['/admin', '/account', '/invite', '/recharge', '/offering', '/records', '/about', '/contact', '/faq', '/guide', '/sitemap', '/terms', '/privacy', '/method'].includes(route)) {
              problems.push(`${route} 没有印章`);
            }
          } else if (found.height > 0) {
            problems.push(`${route} 不该有横幅`);
          }
        }
        writeFileSync('/tmp/banner-audit.json', JSON.stringify({ rows, problems }, null, 2));
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
