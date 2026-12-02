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
        const clearRoutes = ['/', '/bazi', '/lots', '/fengshui', '/astro', '/liuyao'];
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
              const scene = document.querySelector('.scene-slot')?.getBoundingClientRect();
              const main = document.querySelector('.content')?.getBoundingClientRect();
              const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
              const hex = [...document.querySelectorAll('.hex-board > *, .hex-notes > *')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
              let piled = false;
              for (let i = 0; i < hex.length; i += 1) for (let j = i + 1; j < hex.length; j += 1) if (hit(hex[i], hex[j])) piled = true;
              const cast = document.querySelector('.cast-panel')?.getBoundingClientRect();
              const board = document.querySelector('.hex-board')?.getBoundingClientRect();
              return {
                edge,
                sealTop: seal && seal.width > 0 ? seal.top : null,
                titleTop: title && title.width > 0 ? title.top : null,
                sceneLeft: scene?.left ?? 0,
                sceneRight: scene ? window.innerWidth - scene.right : 0,
                leftGap: main?.left ?? 0,
                rightGap: main ? window.innerWidth - main.right : 0,
                vw: window.innerWidth,
                overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                piled,
                castHits: Boolean(cast && board && cast.width > 0 && board.width > 0 && hit(cast, board)),
              };
            });
            if (Math.abs(gap.leftGap - gap.rightGap) > 8) problems.push(`${route} ${width} margin ${gap.leftGap} / ${gap.rightGap}`);
            if (gap.sceneLeft < -16 || gap.sceneRight < -16) problems.push(`${route} ${width} scene ${gap.sceneLeft},${gap.sceneRight}`);
            if (gap.sealTop != null && gap.sealTop < gap.edge - 1) problems.push(`${route} ${width} seal ${gap.sealTop} under ${gap.edge}`);
            if (gap.titleTop != null && gap.titleTop < gap.edge - 1) problems.push(`${route} ${width} title ${gap.titleTop} under ${gap.edge}`);
            if (gap.overflow > 1) problems.push(`${route} ${width} bleed ${gap.overflow}`);
            if (gap.piled) problems.push(`${route} ${width} cards overlap`);
            if (gap.castHits) problems.push(`${route} ${width} coins overlap hex`);
          }
        }
        const barWidths = [390, 900, 1024, 1280, 1440, 1920];
        for (const width of barWidths) {
          await page.setViewport({ width, height: 900 });
          await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
          await page.waitForSelector('.brand.plaque', { timeout: 15000 });
          const bar = await page.evaluate(() => {
            const box = (sel: string) => document.querySelector(sel)?.getBoundingClientRect();
            const plaque = box('.brand.plaque');
            const mid = (r: DOMRect) => (r.top + r.bottom) / 2;
            const buttons = ['.quiet-btn', '.icon-btn', '.account-chip'].map(box).filter((r): r is DOMRect => !!r && r.width > 0);
            const tiles = [...document.querySelectorAll('.glassbar .nav-tile')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
            const edge = box('.edge-frame');
            const seal = box('.brand.plaque > .seal');
            const badgeEl = document.querySelector('.glassbar .nav-tile .test-badge');
            const badge = badgeEl?.getBoundingClientRect();
            const palm = badgeEl?.parentElement?.getBoundingClientRect() ?? null;
            const siblings = [...document.querySelectorAll('.bar-left .nav-tile')].map((el) => el.getBoundingClientRect().width);
            const barBox = box('.glassbar');
            return {
              plaque,
              barH: barBox?.height ?? 0,
              centers: buttons.map((r) => Math.abs(mid(r) - mid(plaque!))),
              edgeOff: edge && edge.width > 0 ? Math.abs(mid(edge) - mid(plaque!)) : null,
              tileCenters: tiles.map((r) => Math.abs(mid(r) - mid(plaque!))),
              sealIn: seal ? seal.top >= plaque!.top - 0.5 && seal.bottom <= plaque!.bottom + 0.5 && seal.left >= plaque!.left - 0.5 && seal.right <= plaque!.right + 0.5 : false,
              badgeIn: badge && palm
                ? badge.top < palm.top && badge.bottom > palm.top && badge.right > palm.right - 2 && badge.left < palm.right
                  && badge.top >= -1 && badge.right <= window.innerWidth + 1
                  && Math.max(...siblings) - Math.min(...siblings) <= 2
                : true,
              links: document.querySelectorAll('.brand-link').length,
            };
          });
          if (bar.links) problems.push(`${width} gold link still in the bar`);
          bar.centers.forEach((delta, index) => {
            if (delta > 1) problems.push(`${width} button ${index} off ${delta}`);
          });
          if (bar.edgeOff != null && bar.edgeOff > 1) problems.push(`${width} edge off ${bar.edgeOff}`);
          if (width >= 1440) {
            if (bar.barH < 84 || bar.barH > 92) problems.push(`${width} bar height ${bar.barH}`);
            if (bar.tileCenters.length < 12) problems.push(`${width} tiles ${bar.tileCenters.length}`);
            bar.tileCenters.forEach((delta, index) => {
              if (delta > 1) problems.push(`${width} tile ${index} off ${delta}`);
            });
            if (!bar.badgeIn) problems.push(`${width} badge not on the tile corner`);
          } else if (bar.tileCenters.length > 0) {
            problems.push(`${width} still showing ${bar.tileCenters.length} tiles`);
          }
          if (!bar.sealIn) problems.push(`${width} seal outside plaque`);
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
