import { useMemo, useRef, useState } from 'react';
import { Compass } from '../components/Compass.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { exportNode } from '../lib/export-png.ts';
import {
  chartHouse,
  DIRECTION_ORDER,
  houseGroup,
  lunarYearOf,
  mingGua,
  yearFlyingStars,
} from '../lib/fengshui.ts';
import { resolveMoment } from '../lib/birth.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { readHouse } from '../lib/read-extra.ts';
import { readingText } from '../lib/reading.ts';
import './fengshui.css';

const PALACE_OF: Record<string, number> = {
  北: 1, 西南: 2, 东: 3, 东南: 4, 西北: 6, 西: 7, 东北: 8, 南: 9,
};

const DIRECTION_GRID: Record<string, string> = { 西南: '1 / 1', 南: '1 / 2', 东南: '1 / 3', 西: '2 / 1', 东: '2 / 3', 西北: '3 / 1', 北: '3 / 2', 东北: '3 / 3' };

const FLY_TINT = ['', '#e8e4dc', '#d2cdc4', '#7dcea0', '#a8d07a', '#e7c98a', '#f4efe6', '#f0a090', '#f6efe2', '#e0b8ee'];

function polar(cx: number, cy: number, radius: number, bearing: number, shift: number): [number, number] {
  const rad = ((bearing - shift) * Math.PI) / 180;
  return [cx + radius * Math.sin(rad), cy - radius * Math.cos(rad)];
}

export function FengshuiPage() {
  const { draft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLElement>(null);
  const [mountain, setMountain] = useState('子');
  const [follow, setFollow] = useState(true);
  const [manualTop, setManualTop] = useState(0);
  const [starYear, setStarYear] = useState(() => new Date().getFullYear());
  const [image, setImage] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(0.55);
  const [overlay, setOverlay] = useState<'compass' | 'grid'>('compass');
  const [picked, setPicked] = useState('南');
  const house = useMemo(() => chartHouse(mountain), [mountain]);
  const top = follow ? house.mountain.bearing : manualTop;
  const person = useMemo(() => {
    try {
      const moment = resolveMoment(profileToBirth(draft));
      const year = lunarYearOf(moment.used.year, moment.used.month, moment.used.day);
      return { gua: mingGua(year, draft.gender), error: '' };
    } catch (err) {
      return { gua: null, error: err instanceof Error ? err.message : '命卦无法计算' };
    }
  }, [draft]);
  const stars = yearFlyingStars(starYear);
  const matched = person.gua ? person.gua.group === house.group : false;
  const topName = DIRECTION_ORDER.reduce((best, dir) => {
    const diff = Math.min(Math.abs(dir.bearing - top), 360 - Math.abs(dir.bearing - top));
    const bestDiff = Math.min(Math.abs(best.bearing - top), 360 - Math.abs(best.bearing - top));
    return diff < bestDiff ? dir : best;
  }).direction;
  const focus = house.directions.find((item) => item.direction === picked) ?? null;
  const focusFly = focus ? stars.byPalace[PALACE_OF[focus.direction] ?? 5] : stars.byPalace[5];
  const good = house.directions.filter((item) => item.luck === '吉');

  function choose(direction: string) {
    setPicked(direction);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    readRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  const steps = ['坐向', '命卦', '流年', '宫位', '说明'];
  const [step, setStep] = useState(0);

  return (
    <div className="pg-fengshui">
      <div className="nav" aria-hidden="true" />
      <header className="ph"><div className="bc">首页 · <b>风水</b></div><div className="tt"><h1>风水</h1><div className="seal">宅</div></div><div className="sub">先定坐山，再看家宅与流年方位</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <div ref={ref} className="panel fs-sheet">
      <div className="fs-steps actions" role="tablist" aria-label="阅读顺序">
        {steps.map((label, index) => (
          <button key={label} className={`btn ${step === index ? '' : 'line'}`} type="button" onClick={() => setStep(index)}>{index + 1} {label}</button>
        ))}
      </div>
      <p className="note">第 {step + 1} 步：{steps[step]}。罗盘居中，九宫按上南下北摆开。</p>
        <BrandCaption kicker="八宅" detail={`坐${house.mountain.name}向${house.facing.name}`} />
        <div className="section-title">
          <h2 className="serif">坐{house.mountain.name}向{house.facing.name} · {house.trigram}宅 · {house.group}宅</h2>
          <ResultActions
            text={`揆象户型 坐${house.mountain.name}向${house.facing.name} ${house.trigram}宅 ${house.group}\n${house.directions.map((item) => `${item.direction}${item.star}${item.luck}`).join(' ')}\n\n${readingText(readHouse(house, person.gua))}`}
            onExport={() => ref.current && void exportNode(ref.current, `揆象-户型-${house.mountain.name}.png`)}
          />
        </div>
        <div className="fgrid" aria-label="罗盘与九宫">
          {house.directions.map((dir) => {
            const fly = stars.byPalace[PALACE_OF[dir.direction] ?? 0];
            return (
              <button
                key={dir.trigram}
                type="button"
                data-palace={dir.trigram}
                data-dir={dir.direction}
                className={`fc fs-palace ${dir.luck === '吉' ? 'is-good' : 'is-bad'}${dir.trigram === house.trigram ? ' is-sit' : ''}${picked === dir.direction ? ' is-on' : ''}`}
                style={{ gridArea: DIRECTION_GRID[dir.direction] }}
                onClick={() => choose(dir.direction)}
              >
                <div className="fch"><b className="serif">{dir.trigram}</b><span>{dir.direction}</span></div>
                <div className="fcs"><span className="hd">{dir.star}</span><span className={`tag ${dir.luck === '吉' ? 'grn' : 'red'}`}>{dir.alias}</span></div>
                <div className="fcf"><i style={{ background: FLY_TINT[fly?.star ?? 0] }} />{dir.luck}<b style={{ color: FLY_TINT[fly?.star ?? 0] }}>{fly?.name}</b></div>
                <small style={{ color: FLY_TINT[fly?.star ?? 0] }}>{fly?.name}</small>
              </button>
            );
          })}
          <div className={`fs-compass${picked === '中' ? ' on' : ''}`} style={{ gridArea: '2 / 2' }}>
            <Compass mountain={mountain} onChange={(name) => { setMountain(name); if (follow) setManualTop(chartHouse(name).mountain.bearing); }} />
            <button type="button" className="fs-center-hit" data-palace="中" onClick={() => choose('中')}>
              中宫 · {stars.centerName}
            </button>
          </div>
        </div>
        <div className="fs-sides">
          <article className="panel">
            <h3 className="serif">坐向 / 命卦</h3>
            <p>坐{house.mountain.name}向{house.facing.name}，{house.trigram}宅，{house.group}宅。</p>
            {person.gua && (
              <p>命卦 {person.gua.year} {person.gua.trigram}{person.gua.hosted ? '（五数寄宫）' : ''} · {person.gua.group}命{matched ? '，与宅同组' : '，与宅不同组'}。</p>
            )}
            {person.error && <p className="error">{person.error}</p>}
          </article>
          <article className="panel">
            <h3 className="serif">流年飞星 / 吉方</h3>
            <p>{starYear} 年 {stars.centerName}入中，顺飞九宫。</p>
            <p>吉方：{good.map((item) => `${item.direction}${item.star}`).join('、')}。</p>
          </article>
        </div>
        <section ref={readRef} className="panel fs-focus" id="fs-read">
          <h2 className="serif">{focus ? `${focus.direction} · ${focus.trigram}` : '中宫'}</h2>
          {focus ? (
            <p>{focus.star}（{focus.alias}）· {focus.level} · {focus.luck === '吉' ? '吉位' : '凶位'} · 流年{focusFly?.name ?? ''}</p>
          ) : (
            <p>中宫 {stars.centerName}。流年从这里顺飞到八方。</p>
          )}
          <ReadingPanel reading={readHouse(house, person.gua)} />
        </section>
      </div>
      <section className="panel">
        <div className="section-title">
          <h2 className="serif">户型图</h2>
          <label className="field">
            流年
            <input type="number" value={starYear} onChange={(e) => setStarYear(Number(e.target.value))} />
          </label>
        </div>
        <div className="form-grid">
          <label className="btn ghost file-btn">
            选择户型图
            <input hidden type="file" accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setImage(String(reader.result));
              reader.readAsDataURL(file);
            }} />
          </label>
          <div className="actions">
            <button className={`btn ${overlay === 'compass' ? '' : 'ghost'}`} onClick={() => setOverlay('compass')}>方位罗盘</button>
            <button className={`btn ${overlay === 'grid' ? '' : 'ghost'}`} onClick={() => setOverlay('grid')}>九宫格</button>
          </div>
          <label className="check">
            <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
            图上方对齐坐山
          </label>
          <label className="field">
            图上方角度 {top}°（{topName}）
            <input type="range" min={0} max={359} value={top} onChange={(e) => { setFollow(false); setManualTop(Number(e.target.value)); }} />
          </label>
          <label className="field">
            叠层透明度 {Math.round(opacity * 100)}%
            <input type="range" min={0.15} max={0.85} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} />
          </label>
        </div>
        <div className="plan-stage mt">
          {image ? <img src={image} alt="户型图" /> : <div className="empty-plan">放入平面图后，八方格会叠在图上，可转动使坐方对准房屋后方。</div>}
          <svg className="overlay" viewBox="0 0 100 100" style={{ opacity: image ? opacity : 0.9 }}>
            {overlay === 'grid' ? (
              <g transform={`rotate(${-top} 50 50)`}>
                <rect x="8" y="8" width="84" height="84" fill="none" stroke="#c6a36a" strokeWidth="0.4" />
                <line x1="36" y1="8" x2="36" y2="92" stroke="#c6a36a" strokeWidth="0.35" />
                <line x1="64" y1="8" x2="64" y2="92" stroke="#c6a36a" strokeWidth="0.35" />
                <line x1="8" y1="36" x2="92" y2="36" stroke="#c6a36a" strokeWidth="0.35" />
                <line x1="8" y1="64" x2="92" y2="64" stroke="#c6a36a" strokeWidth="0.35" />
                {DIRECTION_ORDER.map((dir) => {
                  const star = house.directions.find((item) => item.trigram === dir.trigram);
                  const [x, y] = polar(50, 50, 28, dir.bearing, 0);
                  return (
                    <text key={dir.trigram} x={x} y={y} textAnchor="middle" fill={star?.luck === '吉' ? '#e6d3ab' : '#e7b2aa'} fontSize="3.6" transform={`rotate(${top} ${x} ${y})`}>
                      {dir.direction}{star?.star}
                    </text>
                  );
                })}
              </g>
            ) : (
              <>
                {DIRECTION_ORDER.map((dir) => {
                  const star = house.directions.find((item) => item.trigram === dir.trigram);
                  const [x, y] = polar(50, 50, 34, dir.bearing, top);
                  return (
                    <g key={dir.trigram}>
                      <line x1="50" y1="50" x2={polar(50, 50, 48, dir.bearing - 22.5, top)[0]} y2={polar(50, 50, 48, dir.bearing - 22.5, top)[1]} stroke="#c6a36a" strokeWidth="0.4" />
                      <text x={x} y={y} textAnchor="middle" fill={star?.luck === '吉' ? '#e6d3ab' : '#e7b2aa'} fontSize="4.2">
                        {dir.direction} {star?.star}
                      </text>
                    </g>
                  );
                })}
                <circle cx="50" cy="50" r="48" fill="none" stroke="#c6a36a" strokeWidth="0.4" />
              </>
            )}
          </svg>
        </div>
        <p className="note">命主属{person.gua ? `${person.gua.group}（${houseGroup(person.gua.trigram)}）` : '—'}。户型图只在这一页使用，不写入命例。</p>
      </section>
      </main>
      <footer className="foot"><span>揆象 · 观宅察势，知所进退</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
