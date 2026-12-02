import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const chrome = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/local/bin/google-chrome'].find((path) => existsSync(path));
const WIDTHS = [1440, 1280, 1100, 1024, 900, 800, 768, 700, 500];

describe('合并交付', () => {
  it.skipIf(!chrome || !existsSync('/workspace/dist/index.html'))('在 dist 上量关键项', async () => {
    const port = 47651;
    const server: ChildProcess = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], {
      cwd: '/workspace', stdio: 'ignore',
    });
    const problems: string[] = [];
    const table: Array<Record<string, string | number>> = [];
    try {
      for (let i = 0; i < 40; i += 1) {
        try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* 启动 */ }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox'] });
      try {
        const page = await browser.newPage();
        for (const width of [1024, 1280, 1440]) {
          const height = width === 1024 ? 619 : width === 1280 ? 720 : 900;
          await page.setViewport({ width, height });
          await page.goto(`http://127.0.0.1:${port}/lots`, { waitUntil: 'networkidle0' });
          const lots = await page.evaluate(() => {
            const button = document.querySelector<HTMLElement>('.lots-go');
            const box = button?.getBoundingClientRect();
            const hit = box ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
            const sticks = document.querySelectorAll('.lot-stick').length;
            const angles = [...document.querySelectorAll('.lot-stick')].map((node) => node.getAttribute('transform') ?? '');
            return {
              y: box ? Math.round(box.top) : -1,
              bottom: box ? Math.round(box.bottom) : -1,
              hit: Boolean(hit && (hit === button || button?.contains(hit))),
              sticks,
              angleSpread: new Set(angles).size,
            };
          });
          table.push({ page: '灵签', check: `${width} 摇签钮`, value: `y=${lots.y} bottom=${lots.bottom} hit=${lots.hit} sticks=${lots.sticks}` });
          if (!lots.hit || lots.bottom > height) problems.push(`灵签 ${width} 按钮 bottom ${lots.bottom}`);
          if (lots.sticks < 14 || lots.angleSpread < 8) problems.push(`灵签签条 ${lots.sticks}/${lots.angleSpread}`);
        }

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/lantern`, { waitUntil: 'networkidle0' });
        const lamp = await page.evaluate(() => {
          const lamps = document.querySelector('.lamp-themes')!.getBoundingClientRect();
          const fields = [...document.querySelectorAll('.pray-fields .field')].map((node) => Math.round(node.getBoundingClientRect().top));
          const price = document.querySelector('.duration-cards')!.getBoundingClientRect();
          const button = document.querySelector('.pray-submit')!.getBoundingClientRect();
          const svg = document.querySelector('.wish-lantern')!.getBoundingClientRect();
          const box = document.querySelector<HTMLElement>('.anon-check input');
          const style = box ? getComputedStyle(box) : null;
          return {
            lampY: Math.round(lamps.top),
            formY: fields[0] ?? -1,
            fields,
            priceBottom: Math.round(price.bottom),
            buttonTop: Math.round(button.top),
            buttonBottom: Math.round(button.bottom),
            lampW: Math.round(svg.width),
            appearance: style?.appearance ?? '',
          };
        });
        table.push({ page: '祈福', check: '灯在表单上', value: `灯y=${lamp.lampY} 表单y=${lamp.formY} 灯宽=${lamp.lampW}` });
        table.push({ page: '祈福', check: '三项与价格', value: `tops=${lamp.fields.join(',')} 价格底=${lamp.priceBottom} 按钮顶=${lamp.buttonTop} 按钮底=${lamp.buttonBottom}` });
        if (!(lamp.lampY < lamp.formY)) problems.push('祈福灯不在表单上');
        if (Math.max(...lamp.fields) - Math.min(...lamp.fields) > 2) problems.push('祈福三项不同行');
        if (!(lamp.priceBottom <= lamp.buttonTop + 8)) problems.push('价格不在按钮上');
        if (lamp.lampW < 110 || lamp.lampW > 136) problems.push(`灯宽 ${lamp.lampW}`);
        if (lamp.buttonBottom > 980) problems.push(`祈福按钮偏下 ${lamp.buttonBottom}`);
        if (lamp.appearance === 'auto') problems.push('复选框仍是原生');

        for (const width of WIDTHS) {
          await page.setViewport({ width, height: 900 });
          await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle0' });
          const head = await page.evaluate((wide) => {
            const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((node) => {
              const style = getComputedStyle(node);
              const box = node.getBoundingClientRect();
              return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 2 && box.height > 2 && box.right > 0 && box.left < wide;
            });
            const tiles = visible('.glassbar .nav-tile');
            const more = visible('.nav-more');
            const bar = document.querySelector('.bar-wrap')!.getBoundingClientRect();
            const content = document.querySelector('.content')!.getBoundingClientRect();
            const overflow = document.querySelector('.glassbar')!.scrollWidth - document.querySelector('.glassbar')!.clientWidth;
            return {
              tiles: tiles.length,
              more: more.length,
              almanac: visible('.today-mini').length,
              quiet: visible('[aria-label="心斋"]').length,
              records: visible('[aria-label="档案"]').length,
              login: visible('.account-chip').length,
              barW: Math.round(bar.width),
              contentW: Math.round(content.width),
              delta: Math.round(Math.abs(bar.width - content.width) + Math.abs(bar.left - content.left)),
              overflow,
            };
          }, width);
          table.push({ page: '页头', check: String(width), value: `项=${head.tiles} 更多=${head.more} 黄历=${head.almanac} 心斋=${head.quiet} 档案=${head.records} 登录=${head.login} 宽差=${head.delta} 溢出=${head.overflow}` });
          if (head.delta > 3) problems.push(`页头≠版心 ${width} ${head.delta}`);
          if (head.overflow > 4) problems.push(`页头溢出 ${width} ${head.overflow}`);
          if (width >= 768) {
            if (head.tiles < 11 || head.more > 0 || head.almanac < 1 || head.quiet < 1 || head.records < 1 || head.login < 1) problems.push(`页头缺项 ${width}`);
          } else if (head.tiles > 0 || head.more < 1 || head.quiet < 1 || head.login < 1) {
            problems.push(`窄屏页头 ${width}`);
          }
        }

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/bazi`, { waitUntil: 'networkidle0' });
        await new Promise((resolve) => setTimeout(resolve, 900));
        const bazi = await page.evaluate(() => {
          const studio = document.querySelector('.bazi-studio');
          const cols = studio ? getComputedStyle(studio).gridTemplateColumns : '';
          const rows = [...document.querySelectorAll('.god-rows li')];
          const fat = [...document.querySelectorAll('.god-card *')].filter((node) => {
            const box = (node as HTMLElement).getBoundingClientRect();
            return box.width >= 40 && box.height > box.width && box.height > 24;
          }).length;
          const ring = document.querySelector('.energy-ring')?.innerHTML.includes('linearGradient') ?? false;
          return { studio: Boolean(studio), cols, rows: rows.length, numbers: rows.filter((row) => /\d/.test(row.textContent ?? '')).length, fat, ring, rowH: rows[0] ? Math.round(rows[0].getBoundingClientRect().height) : 0 };
        });
        table.push({ page: '八字', check: '两栏/十神/环', value: `studio=${bazi.studio} cols=${bazi.cols} rows=${bazi.rows} 数=${bazi.numbers} 粗柱=${bazi.fat} 环=${bazi.ring} 行高=${bazi.rowH}` });
        if (!bazi.studio || bazi.rows !== 10 || bazi.numbers !== 10 || bazi.fat > 0 || !bazi.ring) problems.push(`八字 ${JSON.stringify(bazi)}`);

        await page.goto(`http://127.0.0.1:${port}/dreams`, { waitUntil: 'networkidle0' });
        const dream = await page.evaluate(() => {
          const input = document.querySelector('.dream-row textarea')!.getBoundingClientRect();
          const button = document.querySelector('.dream-go')!.getBoundingClientRect();
          return { inputTop: Math.round(input.top), buttonTop: Math.round(button.top), same: Math.abs(input.top - button.top) < 8 };
        });
        table.push({ page: '解梦', check: '同行', value: `输入${dream.inputTop} 按钮${dream.buttonTop}` });
        if (!dream.same) problems.push('解梦不同行');

        await page.goto(`http://127.0.0.1:${port}/liuyao`, { waitUntil: 'networkidle0' });
        const liu = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.hex-col')].map((node) => node.getBoundingClientRect().height)));
        await page.goto(`http://127.0.0.1:${port}/meihua`, { waitUntil: 'networkidle0' });
        const mei = await page.evaluate(() => document.querySelector('.hex-card')?.getBoundingClientRect().height ?? 0);
        table.push({ page: '卦卡', check: '高度', value: `六爻=${Math.round(liu)} 梅花=${Math.round(mei)}` });
        if (liu > 260 || mei > 260) problems.push(`卦卡过高 六爻${Math.round(liu)} 梅花${Math.round(mei)}`);

        await page.setViewport({ width: 1024, height: 619 });
        await page.goto(`http://127.0.0.1:${port}/quiet`, { waitUntil: 'networkidle0' });
        const quiet = await page.evaluate(() => {
          const button = [...document.querySelectorAll('button')].find((node) => node.textContent?.includes('开始'));
          const box = button?.getBoundingClientRect();
          return { bottom: box ? Math.round(box.bottom) : -1, steps: document.querySelectorAll('.zen-steps li').length };
        });
        table.push({ page: '心斋', check: '1024×619 开始', value: `bottom=${quiet.bottom} steps=${quiet.steps}` });
        if (quiet.bottom < 0 || quiet.bottom > 619) problems.push(`心斋开始 ${quiet.bottom}`);

        await page.setViewport({ width: 1440, height: 900 });
        await page.goto(`http://127.0.0.1:${port}/recharge`, { waitUntil: 'networkidle0' });
        const sku = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.sku-grid > button')];
          const tops = cards.map((node) => Math.round(node.getBoundingClientRect().top));
          const height = cards[0] ? Math.round(cards[0].getBoundingClientRect().height) : 0;
          return { n: cards.length, tops, height };
        });
        table.push({ page: '会员', check: '四档', value: `n=${sku.n} h=${sku.height} tops=${sku.tops.join(',')}` });
        if (sku.n !== 4 || sku.height > 88 || Math.max(...sku.tops) - Math.min(...sku.tops) > 2) problems.push(`会员 ${JSON.stringify(sku)}`);

        await page.goto(`http://127.0.0.1:${port}/tarot`, { waitUntil: 'networkidle0' });
        const banner = await page.evaluate(() => Math.round(document.querySelector('.page-banner')?.getBoundingClientRect().height ?? 0));
        table.push({ page: '塔罗', check: '横幅', value: banner });
        if (banner < 128 || banner > 150) problems.push(`塔罗横幅 ${banner}`);

        for (const route of ['/bazi', '/lantern', '/']) {
          await page.goto(`http://127.0.0.1:${port}${route}`, { waitUntil: 'networkidle0' });
          const starCount = await page.evaluate(() => document.querySelectorAll('canvas.starfield, .sky-field').length);
          table.push({ page: route, check: '星空节点', value: starCount });
          if (route === '/' && starCount < 1) problems.push('首页没有星空');
          if (route !== '/' && starCount > 0) problems.push(`${route} 仍有星空`);
        }

        writeFileSync('/tmp/delivery-audit.json', JSON.stringify({ table, problems }, null, 2));
        expect(problems).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      server.kill('SIGTERM');
    }
  }, 180000);
});
