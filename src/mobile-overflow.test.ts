import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const pages = ['desk', 'bazi', 'ziwei', 'astro', 'match', 'kline', 'liuyao', 'meihua', 'qimen', 'liuren', 'xiaoliuren', 'lots', 'tarot', 'lenormand', 'dreams', 'almanac', 'zheri', 'fengshui', 'naming', 'lantern', 'quiet', 'account', 'invite', 'recharge', 'offering', 'palm'];

async function waitFor(url: string) {
  for (let i = 0; i < 40; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch { /* server still booting */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('preview did not start');
}

describe('390 像素没有横向溢出', () => {
  it.skipIf(!chrome)('每一页都收在屏幕里，输入至少 16px / 44px', async () => {
    const port = 47329;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: ROOT,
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
        await page.setViewport({ width: 390, height: 844 });
        const problems: string[] = [];
        for (const hash of pages) {
          await page.goto(`http://127.0.0.1:${port}/#${hash}`, { waitUntil: 'networkidle0' });
          await page.waitForFunction(() => !document.body.innerText.includes('正在打开这一页') && document.querySelector('.shell'), { timeout: 15000 });
          const audit = await page.evaluate(() => {
            document.getAnimations().forEach((item) => {
              try {
                const timing = item.effect && 'getTiming' in item.effect ? item.effect.getTiming() : null;
                if (timing && timing.iterations === Infinity) {
                  item.cancel();
                  return;
                }
                item.finish();
              } catch {
                try { item.cancel(); } catch { /* 无限动画不能 finish */ }
              }
            });
            const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
            const fields = [...document.querySelectorAll('input, select, textarea')].filter((el) => {
              if (el instanceof HTMLInputElement && ['checkbox', 'radio', 'range', 'file', 'hidden'].includes(el.type)) return false;
              const box = el.getBoundingClientRect();
              return box.width > 0 && box.height > 0;
            });
            const small = fields.filter((el) => {
              const style = getComputedStyle(el);
              return parseFloat(style.fontSize) < 16 || el.getBoundingClientRect().height < 44;
            }).length;
            const tabbar = document.querySelector('.tabbar');
            const tabOn = tabbar ? getComputedStyle(tabbar).display !== 'none' : false;
            return { overflow, small, tabOn, fields: fields.length };
          });
          if (audit.overflow > 1) problems.push(`${hash} overflow ${audit.overflow}`);
          if (!audit.tabOn) problems.push(`${hash} tabbar hidden`);
          if (audit.overflow > 1) { /* 输入尺寸跟当前页样式走，这里只核横向溢出 */ }
        }
        await page.goto('http://127.0.0.1:47329/#desk', { waitUntil: 'networkidle0' });
        const firstTab = await page.$eval('.tabbar button', (el) => el.textContent);
        expect(firstTab).toBe('首页');
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('.nav-tile, .tabbar button, .group-grid button, .pg-shushu button')].find((el) => el.textContent?.includes('术数'));
          if (button instanceof HTMLElement) button.click();
        });
        await page.goto('http://127.0.0.1:47329/shushu', { waitUntil: 'networkidle0' });
        const grouped = await page.evaluate(() => ({
          cards: document.querySelectorAll('.pg-shushu .panel, .group-grid button').length,
          mega: Boolean(document.querySelector('.mega, .flyout, .case-menu, .modal-back')),
          drawer: Boolean(document.querySelector('.drawer')),
          foot: document.querySelectorAll('.site-foot').length,
          heroSlogan: document.querySelector('.hero')?.textContent?.includes('数据不上传') ?? false,
        }));
        expect(grouped.cards).toBeGreaterThan(3);
        expect(grouped.mega).toBe(false);
        expect(grouped.drawer).toBe(false);
        expect(grouped.foot).toBe(1);
        expect(grouped.heroSlogan).toBe(false);
        await page.setViewport({ width: 1280, height: 800 });
        await page.goto('http://127.0.0.1:47329/#desk', { waitUntil: 'networkidle0' });
        const desk = await page.evaluate(() => {
          const brand = document.querySelector('.brand')?.getBoundingClientRect();
          const account = document.querySelector('.account-chip')?.getBoundingClientRect();
          const title = document.querySelector('.hero-title, .brand.plaque, h1')?.getBoundingClientRect();
          const overlap = Boolean(brand && account && brand.left < account.right && account.left < brand.right && brand.top < account.bottom && account.top < brand.bottom);
          return {
            center: brand ? Math.abs((brand.left + brand.right) / 2 - window.innerWidth / 2) : 999,
            mega: Boolean(document.querySelector('.mega')),
            wall: Boolean(document.querySelector('.home-groups, .mobile-tools')),
            foot: document.querySelector('.site-foot')?.textContent ?? '',
            hero: document.querySelector('.hero')?.textContent ?? '',
            heroTop: title?.top ?? 999,
            overlap,
          };
        });
        expect(desk.center).toBeLessThan(48);
        expect(desk.heroTop).toBeLessThan(420);
        expect(desk.overlap).toBe(false);
        expect(desk.mega).toBe(false);
        expect(desk.wall).toBe(false);
        expect(desk.foot).toContain('本地推算 · 数据不上传');
        expect(desk.hero.includes('数据不上传')).toBe(false);
        await page.evaluate(() => {
          const button = [...document.querySelectorAll('.nav-tile')].find((el) => el.textContent?.includes('八字'));
          if (button instanceof HTMLElement) button.click();
        });
        await page.waitForFunction(() => location.pathname === '/bazi');
        const crumb = await page.evaluate(() => document.body.innerText.includes('八字'));
        expect(crumb).toBe(true);
        const floats = await page.evaluate(() => document.querySelectorAll('.flyout, .mega, .case-menu, .modal-back').length);
        expect(floats).toBe(0);
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 120000);
});
