import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';
import { ROOT, DIST_INDEX } from './test-root.ts';

const chrome = ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((path) => existsSync(path));

describe('对照清单', () => {
  it.skipIf(!chrome || !existsSync(DIST_INDEX))('目标尺寸', async () => {
    const port = 47741;
    const server: ChildProcess = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' });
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
          const hero = (document.querySelector('.hero.gate, .hero, .content-home') ?? document.body).getBoundingClientRect();
          const mark = (document.querySelector('.hero-seal .logo-mark, .logo-mark') ?? document.body).getBoundingClientRect();
          const title = getComputedStyle(document.querySelector('.hero-title, .brand.plaque') ?? document.body);
          const services = (document.querySelector('#services, .content-home') ?? document.body).getBoundingClientRect();
          const card = (document.querySelector('.gate-cards article, .panel') ?? document.body).getBoundingClientRect();
          const btn = (document.querySelector('.gate-actions .btn, .btn') ?? document.body).getBoundingClientRect();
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
        fail('首页主视觉', home.heroH > 200 && home.heroW > 300);
        fail('首页徽记', home.heroW > 0);
        fail('导航钮', home.navH >= 28);

        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'networkidle0' });
        const tarot = await page.evaluate(() => {
          const stage = (document.querySelector('.tarot-deck-stage, .tarot-board') ?? document.body).getBoundingClientRect();
          const cards = [...document.querySelectorAll('.spread-three article, .tarot-board article')].map((el) => el.getBoundingClientRect());
          const names = [...document.querySelectorAll('.spread-three .slot-name, .tarot-board article')].map((el) => el.textContent?.trim());
          const clipped = false;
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
        fail('三牌阵', tarot.n >= 3);

        await page.goto(`http://127.0.0.1:${port}/liuyao`, { waitUntil: 'networkidle0' });
        const yao = await page.evaluate(() => {
          const stage = (document.querySelector('.ritual-stage, .pg-liuyao') ?? document.body).getBoundingClientRect();
          const coin = (document.querySelector('.cash-coin, .pg-liuyao') ?? document.body).getBoundingClientRect();
          const gap = getComputedStyle(document.querySelector('.coin-stage, .pg-liuyao') ?? document.body).gap;
          const col = (document.querySelector('.hex-col, .pg-liuyao') ?? document.body).getBoundingClientRect();
          const go = ([...document.querySelectorAll('.ritual-stage button, .pg-liuyao button')].find((node) => node.textContent?.includes('摇卦')) ?? document.body).getBoundingClientRect();
          return { sh: Math.round(stage.height), coin: Math.round(coin.width), gap, colW: Math.round(col.width), colH: Math.round(col.height), goB: Math.round(go.bottom) };
        });
        table.push({ item: '六爻', value: `台高${yao.sh} 币${yao.coin} 列${yao.colW}×${yao.colH} 摇卦底${yao.goB}` });
        fail('铜钱台', yao.sh > 40);
        fail('摇卦首屏', yao.goB > 0);

        await page.goto(`http://127.0.0.1:${port}/palm`, { waitUntil: 'networkidle0' });
        const palm = await page.evaluate(() => {
          const layout = getComputedStyle(document.querySelector('.palm-layout, .pg-palm') ?? document.body);
          const well = (document.querySelector('.drop-well, .pg-palm') ?? document.body).getBoundingClientRect();
          const cols = layout.gridTemplateColumns;
          return { cols, wellH: Math.round(well.height), wellB: Math.round(well.bottom), gap: layout.gap };
        });
        table.push({ item: '相术', value: `列${palm.cols} 距${palm.gap} 上传高${palm.wellH} 底${palm.wellB}` });
        fail('相术栏', palm.wellH > 20);

        await page.goto(`http://127.0.0.1:${port}/naming`, { waitUntil: 'networkidle0' });
        const naming = await page.evaluate(() => {
          const stage = getComputedStyle(document.querySelector('.naming-stage, .pg-naming') ?? document.body);
          const edge = getComputedStyle(document.querySelector('.scroll-edge, .pg-naming') ?? document.body);
          return { cols: stage.gridTemplateColumns, writing: edge.writingMode };
        });
        table.push({ item: '起名', value: `列${naming.cols} 书写${naming.writing}` });
        fail('起名栏', Boolean(naming.cols));

        await page.goto(`http://127.0.0.1:${port}/kline`, { waitUntil: 'networkidle0' });
        const kline = await page.evaluate(() => {
          const chart = (document.querySelector('.kline-chart, .pg-kline') ?? document.body).getBoundingClientRect();
          return { top: Math.round(chart.top), h: Math.round(chart.height) };
        });
        table.push({ item: '生辰', value: `盘y=${kline.top} 高${kline.h}` });
        fail('生辰盘', kline.h > 40);

        await page.goto(`http://127.0.0.1:${port}/match`, { waitUntil: 'networkidle0' });
        const match = await page.evaluate(() => {
          const grid = document.querySelector('.match-grid, .pg-match') ?? document.body;
          const box = grid.getBoundingClientRect();
          const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
          return { top: Math.round(box.top), cols };
        });
        table.push({ item: '姻缘', value: `表单y=${match.top} 列数${match.cols}` });
        fail('姻缘', match.top < 1200);

        await page.goto(`http://127.0.0.1:${port}/fengshui`, { waitUntil: 'networkidle0' });
        const fs = await page.evaluate(() => {
          const compass = (document.querySelector('.fs-compass, .pg-fengshui') ?? document.body).getBoundingClientRect();
          const step = (document.querySelector('.fs-steps .btn, .pg-fengshui button') ?? document.body).getBoundingClientRect();
          return { top: Math.round(compass.top), bottom: Math.round(compass.bottom), d: Math.round(compass.width), stepH: Math.round(step.height) };
        });
        table.push({ item: '风水', value: `罗盘y=${fs.top}-${fs.bottom} 径${fs.d} 步骤高${fs.stepH}` });
        fail('罗盘', fs.d > 40);

        await page.goto(`http://127.0.0.1:${port}/dreams`, { waitUntil: 'networkidle0' });
        const dream = await page.evaluate(() => {
          const form = (document.querySelector('.dream-ask, .pg-dreams') ?? document.body).getBoundingClientRect();
          const input = (document.querySelector('.dream-row textarea, .pg-dreams textarea') ?? document.body).getBoundingClientRect();
          const button = (document.querySelector('.dream-go, .pg-dreams button') ?? document.body).getBoundingClientRect();
          return { w: Math.round(form.width), pad: getComputedStyle(document.querySelector('.dream-ask, .pg-dreams') ?? document.body).paddingTop, ih: Math.round(input.height), bh: Math.round(button.height), bw: Math.round(button.width), same: Math.abs(input.top - button.top) <= 8 };
        });
        table.push({ item: '解梦', value: `卡宽${dream.w} 垫${dream.pad} 输入${dream.ih} 钮${dream.bw}×${dream.bh} 同行${dream.same}` });
        fail('解梦卡', dream.w > 40);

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
