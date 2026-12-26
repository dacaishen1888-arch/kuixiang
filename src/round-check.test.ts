import { existsSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { knownPaths } from './components/nav-data.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));
const routes = ['/', ...knownPaths().filter((path) => path !== '/zodiac' && path !== '/zen')];

describe('本轮页面检查', () => {
  it.skipIf(!chrome)('居中、背景、风水九宫、音效、塔罗和起名动画', async () => {
    const port = 47421;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    const problems: string[] = [];
    try {
      for (let i = 0; i < 40; i += 1) {
        try {
          if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break;
        } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({
        executablePath: chrome,
        headless: true,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
      });
      try {
        const page = await browser.newPage();
        const heroes = new Map<string, string>();
        const bgs = new Map<string, string>();
        for (const width of [1440, 375]) {
          await page.setViewport({ width, height: 900 });
          for (const route of routes) {
            await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('.glassbar', { timeout: 15000 });
            const audit = await page.evaluate(() => {
              const fails: string[] = [];
              const content = document.querySelector('.content');
              const contentBox = content?.getBoundingClientRect();
              const h1 = document.querySelector('h1');
              if (h1 && contentBox && h1.getBoundingClientRect().width > 0) {
                const box = h1.getBoundingClientRect();
                const delta = Math.abs((box.left + box.right) / 2 - (contentBox.left + contentBox.right) / 2);
                if (delta > 2) fails.push(`h1 ${delta.toFixed(2)}`);
              }
              const grids = document.querySelectorAll('.card-grid, .lamp-themes, .spread-pick, .hot-cards, .dream-cats, .choice-cards, .service-grid, .zodiac-grid, .entry-grid, .group-grid, .duration-cards');
              grids.forEach((grid) => {
                const kids = [...grid.children].filter((node) => node.matches('button, article, a'));
                if (kids.length < 2) return;
                const tops = kids.map((node) => node.getBoundingClientRect().top);
                const maxTop = Math.max(...tops);
                const row = kids.filter((_, index) => Math.abs(tops[index] - maxTop) < 6);
                const left = Math.min(...row.map((node) => node.getBoundingClientRect().left));
                const right = Math.max(...row.map((node) => node.getBoundingClientRect().right));
                const gridBox = grid.getBoundingClientRect();
                const delta = Math.abs((left + right) / 2 - (gridBox.left + gridBox.right) / 2);
                if (delta > 2) fails.push(`grid ${grid.className} ${delta.toFixed(2)}`);
              });
              const shell = document.querySelector('.shell');
              const hero = document.querySelector('[data-hero]')?.getAttribute('data-hero') ?? '';
              const bg = shell?.getAttribute('data-bg') ?? '';
              const star = Boolean(document.querySelector('.starfield'));
              const ling = document.body.innerText.includes('灵境') || /ljingx|lingjing/i.test(document.documentElement.innerHTML);
              const plaque = document.querySelector('.brand.plaque')?.getBoundingClientRect();
              if (!plaque || plaque.width < 40 || plaque.right > window.innerWidth + 1 || plaque.left < -1) fails.push('logo');
              return { fails, hero, bg, star, ling };
            });
            if (audit.ling) problems.push(`${width} ${route} 灵境`);
            if (route === '/' && !audit.star) problems.push(`${width} 首页没有星空`);
            if (route !== '/' && audit.star) problems.push(`${width} ${route} 有星空`);
            audit.fails.forEach((line) => problems.push(`${width} ${route} ${line}`));
            if (width === 1440) {
              if (audit.hero) {
                const prev = heroes.get(audit.hero);
                if (prev) problems.push(`页头重复 ${audit.hero} ${prev} ${route}`);
                else heroes.set(audit.hero, route);
              } else if (route !== '/') problems.push(`${route} 没有页头`);
              if (audit.bg) {
                const prev = bgs.get(audit.bg);
                if (prev) problems.push(`背景重复 ${audit.bg} ${prev} ${route}`);
                else bgs.set(audit.bg, route);
              }
            }
          }
        }

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/fengshui`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('[data-palace="离"]');
        const bagua = await page.evaluate(() => {
          const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
          const mid = (node?: DOMRect) => (node ? (node.left + node.right) / 2 : 0);
          const li = box('[data-palace="离"]');
          const kan = box('[data-palace="坎"]');
          const zhen = box('[data-palace="震"]');
          const dui = box('[data-palace="兑"]');
          const qian = box('[data-palace="乾"]');
          const kun = box('[data-palace="坤"]');
          const gen = box('[data-palace="艮"]');
          const xun = box('[data-palace="巽"]');
          const compass = box('.fs-compass');
          const board = box('.fs-board');
          const names = [...document.querySelectorAll('.compass-wrap text')].map((node) => node.textContent ?? '').join('');
          const mountains = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];
          return {
            south: Boolean(li && kan && li.top < kan.top),
            east: Boolean(zhen && dui && zhen.left < dui.left),
            qian: Boolean(qian && compass && qian.left > mid(compass) && qian.top > (compass?.top ?? 0)),
            kun: Boolean(kun && compass && kun.left > mid(compass) && kun.top < (compass?.top ?? 0) + 40),
            gen: Boolean(gen && compass && gen.right < mid(compass) && gen.top > (compass?.top ?? 0)),
            xun: Boolean(xun && compass && xun.right < mid(compass) && xun.bottom < (compass?.bottom ?? 0)),
            center: compass && board ? Math.abs(mid(compass) - mid(board)) : 99,
            axis: Boolean(document.querySelector('.sit-axis')),
            mountains: mountains.every((name) => names.includes(name)),
          };
        });
        if (!bagua.south || !bagua.east || !bagua.qian || !bagua.kun || !bagua.gen || !bagua.xun) problems.push(`九宫方位 ${JSON.stringify(bagua)}`);
        if (bagua.center > 2) problems.push(`罗盘偏离 ${bagua.center.toFixed(2)}`);
        if (!bagua.axis) problems.push('没有坐向红线');
        if (!bagua.mountains) problems.push('二十四山不全');
        await page.click('[data-palace="离"]');
        const focus = await page.$eval('.fs-focus', (node) => node.textContent ?? '');
        if (!focus.includes('南') || !focus.includes('离')) problems.push('选中宫未联动');

        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.tarot-sheet h2');
        const order = await page.$$eval('.tarot-sheet h2', (nodes) => nodes.map((node) => node.textContent ?? ''));
        if (!order[0]?.includes('要问的事') || !order[1]?.includes('选择牌阵') || !order[2]) problems.push(`塔罗顺序 ${order.join(' | ')}`);
        const sameCard = await page.evaluate(() => {
          const ask = document.querySelector('.tarot-ask');
          const slots = document.querySelector('.tarot-slots');
          return Boolean(ask?.querySelector('.tarot-act .btn.gold') && ask.textContent?.includes('购买解惑之钥') && slots?.querySelector('.tarot-grid'));
        });
        if (!sameCard) problems.push('占卜按钮不在问事卡内');

        await page.goto(`http://127.0.0.1:${port}/naming`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.scroll-pane');
        const motion = await page.evaluate(async () => {
          const pane = document.querySelector('.scroll-pane[data-open="0"]');
          const button = pane?.querySelector('button');
          if (!pane || !button) return { before: 0, mid: 0, after: 0 };
          const before = pane.getBoundingClientRect().width;
          button.click();
          await new Promise((resolve) => setTimeout(resolve, 220));
          const mid = pane.getBoundingClientRect().width;
          await new Promise((resolve) => setTimeout(resolve, 500));
          const after = pane.getBoundingClientRect().width;
          return { before, mid, after };
        });
        if (!(motion.mid > motion.before + 24 && motion.mid < motion.after - 8)) problems.push(`起名动画 ${JSON.stringify(motion)}`);

        await page.goto(`http://127.0.0.1:${port}/quiet`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => [...document.querySelectorAll('button')].some((node) => node.textContent === '开始'));
        await page.evaluate(() => {
          [...document.querySelectorAll('button')].find((node) => node.textContent === '开始')?.click();
        });
        await new Promise((resolve) => setTimeout(resolve, 250));
        const quiet = await page.evaluate(() => ({
          state: window.__kuixiangQuiet?.state() ?? '',
          level: window.__kuixiangQuiet?.level() ?? 0,
        }));
        if (quiet.state !== 'running' || quiet.level <= 0) problems.push(`心斋音效 ${JSON.stringify(quiet)}`);

        // 仪式音效默认开：先关再开，开的那一下应真响。
        await page.click('.sound-toggle');
        await page.click('.sound-toggle');
        await new Promise((resolve) => setTimeout(resolve, 250));
        const tone = await page.evaluate(() => window.__kuixiangTone ?? null);
        if (!tone || tone.state !== 'running' || tone.peak <= 0) problems.push(`页脚音效 ${JSON.stringify(tone)}`);

        await page.goto(`http://127.0.0.1:${port}/palm`, { waitUntil: 'domcontentloaded' });
        const badge = await page.evaluate(() => {
          const node = document.querySelector('.title-badge');
          if (!node) return null;
          const style = getComputedStyle(node);
          return { size: parseFloat(style.fontSize), weight: style.fontWeight, bg: style.backgroundColor };
        });
        if (!badge || badge.size < 11 || Number(badge.weight) < 600) problems.push(`角标 ${JSON.stringify(badge)}`);

        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 420000);
});
