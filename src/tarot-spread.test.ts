import { existsSync, mkdirSync } from 'node:fs';
import { spawn, type ChildProcess } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('塔罗牌阵', () => {
  it.skipIf(!chrome)('坐标一致、U 形、十字齐全、首屏能放下按钮', async () => {
    const port = 47521;
    const server: ChildProcess = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace',
      stdio: 'ignore',
    });
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/tarot`)).ok) break; } catch { /* 启动中 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        mkdirSync('/tmp/kx-shots', { recursive: true });
        const names = ['单张', '三牌阵', '五牌阵', '月亮牌阵', '马蹄形', '凯尔特十字'];
        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'networkidle0' });
        for (const name of names) {
          await page.evaluate((label) => {
            const button = [...document.querySelectorAll('.spread-pick button')].find((node) => node.textContent?.includes(label));
            if (button instanceof HTMLElement) button.click();
          }, name);
          await new Promise((resolve) => setTimeout(resolve, 60));
          const audit = await page.evaluate(() => {
            const board = document.querySelector('.tarot-board')!;
            const cards = [...board.querySelectorAll('article')];
            const marks = [...document.querySelectorAll('.spread-pick button.on [data-i]')];
            const mismatch = cards.filter((card) => {
              const mark = marks.find((node) => node.getAttribute('data-i') === card.getAttribute('data-i'));
              return !mark || mark.getAttribute('data-x') !== card.getAttribute('data-x') || mark.getAttribute('data-y') !== card.getAttribute('data-y');
            }).length;
            const boxes = cards.map((node) => node.getBoundingClientRect());
            const hits: string[] = [];
            for (let i = 0; i < boxes.length; i += 1) {
              for (let j = i + 1; j < boxes.length; j += 1) {
                const crossPair = board.getAttribute('data-spread') === 'cross' && i === 0 && j === 1;
                const a = boxes[i];
                const b = boxes[j];
                const hit = a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
                if (hit && !crossPair) hits.push(`${i}-${j}`);
              }
            }
            const spread = board.getAttribute('data-spread');
            let horse = null;
            if (spread === 'horse') {
              const top = (index: number) => boxes[index].top;
              const mid = (index: number) => (boxes[index].left + boxes[index].right) / 2;
              const center = mid(3);
              horse = {
                fourLowest: top(3) > Math.max(top(0), top(1), top(2), top(4), top(5), top(6)) - 0.5,
                ends: Math.abs(top(0) - top(6)) <= 1 && top(0) < top(1) && top(1) < top(2) && top(2) < top(3),
                mirror: [[0, 6], [1, 5], [2, 4]].every(([left, right]) => Math.abs((mid(left) + mid(right)) / 2 - center) <= 2 && Math.abs(top(left) - top(right)) <= 1),
              };
            }
            const face = document.querySelector('.is-cross .card-back')?.getBoundingClientRect();
            const present = cards[0]?.querySelector('.slot-name')?.getBoundingClientRect();
            const nameSize = cards[0] ? parseFloat(getComputedStyle(cards[0].querySelector('.slot-name')!).fontSize) : 0;
            const stateSize = cards[0] ? parseFloat(getComputedStyle(cards[0].querySelector('.slot-state')!).fontSize) : 0;
            return {
              n: cards.length,
              mismatch,
              hits,
              horse,
              height: board.getBoundingClientRect().height,
              nameSize,
              stateSize,
              cover: Boolean(face && present && face.bottom > present.top + 1 && face.left < present.right && face.right > present.left),
            };
          });
          expect(audit.mismatch, name).toBe(0);
          expect(audit.hits, name).toEqual([]);
          expect(audit.nameSize, name).toBeGreaterThanOrEqual(12);
          expect(audit.stateSize, name).toBeGreaterThanOrEqual(13);
          if (name === '凯尔特十字') {
            expect(audit.n).toBe(10);
            expect(audit.height).toBeLessThanOrEqual(440);
            expect(audit.cover).toBe(false);
          }
          if (name === '马蹄形') {
            expect(audit.horse?.fourLowest).toBe(true);
            expect(audit.horse?.ends).toBe(true);
            expect(audit.horse?.mirror).toBe(true);
          }
          const shot = name === '凯尔特十字' ? 'cross' : name === '马蹄形' ? 'horse' : name === '月亮牌阵' ? 'moon' : name === '五牌阵' ? 'five' : name === '三牌阵' ? 'three' : 'one';
          await (await page.$('.tarot-slots'))?.screenshot({ path: `/tmp/kx-shots/spread-${shot}.png` });
        }
        for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
          await page.setViewport(size);
          await page.evaluate(() => {
            const button = [...document.querySelectorAll('.spread-pick button')].find((node) => node.textContent?.includes('凯尔特十字'));
            if (button instanceof HTMLElement) button.click();
          });
          await page.evaluate(() => window.scrollTo(0, 0));
          await new Promise((resolve) => setTimeout(resolve, 40));
          const fit = await page.evaluate(() => {
            const board = document.querySelector('.tarot-board')!.getBoundingClientRect();
            const act = document.querySelector('.tarot-act')!.getBoundingClientRect();
            const need = Math.max(0, board.bottom - window.innerHeight, act.bottom - window.innerHeight);
            return { need, board: board.bottom, act: act.bottom, view: window.innerHeight };
          });
          expect(fit.need, `${size.width}x${size.height}`).toBeLessThanOrEqual(80);
          await page.screenshot({ path: `/tmp/kx-shots/tarot-fit-${size.width}.png` });
        }
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 90000);
});
