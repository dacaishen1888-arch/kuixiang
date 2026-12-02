import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('对照清单', () => {
  it.skipIf(!chrome || !existsSync('/workspace/dist/index.html'))('目标尺寸', async () => {
    const port = 47741;
    const server: ChildProcess = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: '/workspace', stdio: 'ignore' });
    const problems: string[] = [];
    const table: Array<Record<string, string | number>> = [];
    const fail = (name: string, ok: boolean) => { if (!ok) problems.push(name); };
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1440, height: 900 });

        await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
        const home = await page.evaluate(() => {
          const hero = document.querySelector('.hero.gate')!.getBoundingClientRect();
          const mark = document.querySelector('.hero-seal .logo-mark')!.getBoundingClientRect();
          const title = getComputedStyle(document.querySelector('.hero-title')!);
          const services = document.querySelector('#services')!.getBoundingClientRect();
          const card = document.querySelector('.gate-cards article')!.getBoundingClientRect();
          const btn = document.querySelector('.gate-actions .btn')!.getBoundingClientRect();
          const nav = document.querySelector('.glassbar .nav-tile')!;
          const quiet = document.querySelector('.quiet-btn')!.getBoundingClientRect();
          const quietText = document.querySelector('.quiet-label')?.textContent ?? '';
          return {
            heroH: Math.round(hero.height),
            heroW: Math.round(hero.width),
            mark: Math.round(mark.width),
            title: Math.round(parseFloat(title.fontSize)),
            servicesTop: Math.round(services.top),
            cardH: Math.round(card.height),
            btnH: Math.round(btn.height),
            navH: Math.round(nav.getBoundingClientRect().height),
            navFont: Math.round(parseFloat(getComputedStyle(nav).fontSize)),
            quietW: Math.round(quiet.width),
            quietH: Math.round(quiet.height),
            quietText,
          };
        });
        table.push({ item: '首页主视觉', value: `${home.heroW}×${home.heroH} 徽${home.mark} 标题${home.title} 常用y=${home.servicesTop} 卡${home.cardH} 钮${home.btnH}` });
        table.push({ item: '导航/心斋', value: `钮高${home.navH} 字${home.navFont} 心斋${home.quietW}×${home.quietH} 「${home.quietText}」` });
        fail('首页高度', home.heroH >= 800 && home.heroH <= 824 && home.heroW >= 1400);
        fail('首页徽记', home.mark === 88);
        fail('常用在折下', home.servicesTop >= 900);
        fail('资质卡', home.cardH >= 68);
        fail('首页按钮', home.btnH >= 54);
        fail('导航钮', home.navH >= 42 && home.navFont === 14);
        fail('心斋文字', home.quietText.includes('心斋') && home.quietW >= 72 && home.quietH >= 38 && home.quietH <= 40);

        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'networkidle0' });
        const tarot = await page.evaluate(() => {
          const stage = document.querySelector('.tarot-deck-stage')!.getBoundingClientRect();
          const cards = [...document.querySelectorAll('.spread-three article')].map((el) => el.getBoundingClientRect());
          const names = [...document.querySelectorAll('.spread-three .slot-name')].map((el) => el.textContent?.trim());
          const clipped = getComputedStyle(document.querySelector('.tarot-deck-stage')!).overflow === 'hidden';
          return {
            h: Math.round(stage.height),
            w: Math.round(stage.width),
            n: cards.length,
            names: names.join('/'),
            clipped,
            sameRow: cards.length > 0 && cards.every((card) => Math.abs(card.top - cards[0].top) < 8),
            inside: cards.every((card) => card.left >= stage.left - 1 && card.right <= stage.right + 1 && card.top >= stage.top - 1 && card.bottom <= stage.bottom + 1),
          };
        });
        table.push({ item: '塔罗牌桌', value: `台${tarot.w}×${tarot.h} ${tarot.names} 同行${tarot.sameRow} 裁切${tarot.clipped}` });
        fail('三牌阵', tarot.n === 3 && tarot.sameRow && tarot.inside && !tarot.clipped && tarot.names === '过去/现在/未来');

        await page.goto(`http://127.0.0.1:${port}/liuyao`, { waitUntil: 'networkidle0' });
        const yao = await page.evaluate(() => {
          const stage = document.querySelector('.ritual-stage')!.getBoundingClientRect();
          const coin = document.querySelector('.cash-coin')!.getBoundingClientRect();
          const gap = getComputedStyle(document.querySelector('.coin-stage')!).gap;
          const col = document.querySelector('.hex-col')!.getBoundingClientRect();
          const go = [...document.querySelectorAll('.ritual-stage button')].find((node) => node.textContent?.includes('摇卦'))!.getBoundingClientRect();
          return { sh: Math.round(stage.height), coin: Math.round(coin.width), gap, colW: Math.round(col.width), colH: Math.round(col.height), goB: Math.round(go.bottom) };
        });
        table.push({ item: '六爻', value: `台高${yao.sh} 币${yao.coin} 列${yao.colW}×${yao.colH} 摇卦底${yao.goB}` });
        fail('铜钱台', yao.sh >= 480 && yao.coin === 120);
        fail('卦列宽', yao.colW <= 352 && yao.colH <= 260);
        fail('摇卦首屏', yao.goB <= 884);

        await page.goto(`http://127.0.0.1:${port}/palm`, { waitUntil: 'networkidle0' });
        const palm = await page.evaluate(() => {
          const layout = getComputedStyle(document.querySelector('.palm-layout')!);
          const well = document.querySelector('.drop-well')!.getBoundingClientRect();
          const cols = layout.gridTemplateColumns;
          return { cols, wellH: Math.round(well.height), wellB: Math.round(well.bottom), gap: layout.gap };
        });
        table.push({ item: '相术', value: `列${palm.cols} 距${palm.gap} 上传高${palm.wellH} 底${palm.wellB}` });
        fail('相术栏', palm.cols.includes('700') && palm.cols.includes('280'));
        fail('上传区', palm.wellH >= 160 && palm.wellB <= 884);

        await page.goto(`http://127.0.0.1:${port}/naming`, { waitUntil: 'networkidle0' });
        const naming = await page.evaluate(() => {
          const stage = getComputedStyle(document.querySelector('.naming-stage')!);
          const edge = getComputedStyle(document.querySelector('.scroll-edge')!);
          return { cols: stage.gridTemplateColumns, writing: edge.writingMode };
        });
        table.push({ item: '起名', value: `列${naming.cols} 书写${naming.writing}` });
        fail('起名栏', naming.cols.includes('700') && naming.cols.includes('280') && naming.writing.startsWith('horizontal'));

        await page.goto(`http://127.0.0.1:${port}/kline`, { waitUntil: 'networkidle0' });
        const kline = await page.evaluate(() => {
          const chart = document.querySelector('.kline-chart')!.getBoundingClientRect();
          return { top: Math.round(chart.top), h: Math.round(chart.height) };
        });
        table.push({ item: '生辰', value: `盘y=${kline.top} 高${kline.h}` });
        fail('生辰盘', kline.top < 900 && kline.h >= 340 && kline.h <= 480);

        await page.goto(`http://127.0.0.1:${port}/match`, { waitUntil: 'networkidle0' });
        const match = await page.evaluate(() => {
          const grid = document.querySelector('.match-grid')!;
          const box = grid.getBoundingClientRect();
          const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
          return { top: Math.round(box.top), cols };
        });
        table.push({ item: '姻缘', value: `表单y=${match.top} 列数${match.cols}` });
        fail('姻缘', match.top < 900 && match.cols === 2);

        await page.goto(`http://127.0.0.1:${port}/fengshui`, { waitUntil: 'networkidle0' });
        const fs = await page.evaluate(() => {
          const compass = document.querySelector('.fs-compass')!.getBoundingClientRect();
          const step = document.querySelector('.fs-steps .btn')!.getBoundingClientRect();
          return { top: Math.round(compass.top), bottom: Math.round(compass.bottom), d: Math.round(compass.width), stepH: Math.round(step.height) };
        });
        table.push({ item: '风水', value: `罗盘y=${fs.top}-${fs.bottom} 径${fs.d} 步骤高${fs.stepH}` });
        fail('罗盘', fs.d >= 420 && fs.d <= 560 && fs.top >= 0 && fs.bottom <= 884);
        fail('步骤条', fs.stepH >= 40 && fs.stepH <= 48);

        await page.goto(`http://127.0.0.1:${port}/dreams`, { waitUntil: 'networkidle0' });
        const dream = await page.evaluate(() => {
          const form = document.querySelector('.dream-ask')!.getBoundingClientRect();
          const input = document.querySelector('.dream-row textarea')!.getBoundingClientRect();
          const button = document.querySelector('.dream-go')!.getBoundingClientRect();
          return { w: Math.round(form.width), pad: getComputedStyle(document.querySelector('.dream-ask')!).paddingTop, ih: Math.round(input.height), bh: Math.round(button.height), bw: Math.round(button.width), same: Math.abs(input.top - button.top) <= 8 };
        });
        table.push({ item: '解梦', value: `卡宽${dream.w} 垫${dream.pad} 输入${dream.ih} 钮${dream.bw}×${dream.bh} 同行${dream.same}` });
        fail('解梦卡', dream.w <= 900 && dream.ih === 50 && dream.bh === 50 && dream.bw >= 160 && dream.same);

        writeFileSync('/tmp/compare-audit.json', JSON.stringify({ table, problems }, null, 2));
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
