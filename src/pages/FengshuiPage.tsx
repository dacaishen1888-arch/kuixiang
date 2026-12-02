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
  PALACE_GRID,
  yearFlyingStars,
  directionTrigram,
} from '../lib/fengshui.ts';
import { resolveMoment } from '../lib/birth.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { readHouse } from '../lib/read-extra.ts';
import { readingText } from '../lib/reading.ts';

function polar(cx: number, cy: number, radius: number, bearing: number, shift: number): [number, number] {
  const rad = ((bearing - shift) * Math.PI) / 180;
  return [cx + radius * Math.sin(rad), cy - radius * Math.cos(rad)];
}

export function FengshuiPage() {
  const { draft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [mountain, setMountain] = useState('子');
  const [follow, setFollow] = useState(true);
  const [manualTop, setManualTop] = useState(0);
  const [starYear, setStarYear] = useState(() => new Date().getFullYear());
  const [image, setImage] = useState<string | null>(null);
  const [opacity, setOpacity] = useState(0.55);
  const [overlay, setOverlay] = useState<'compass' | 'grid'>('compass');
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

  const [step, setStep] = useState(0);
  const steps = ['坐向', '命卦', '流年', '宫位', '说明'];
  return (
    <div className="stack">
      <div className="actions">
        {steps.map((label, index) => (
          <button key={label} className={`btn ${step === index ? '' : 'line'}`} type="button" onClick={() => setStep(index)}>{index + 1} {label}</button>
        ))}
      </div>
      <p className="note">第 {step + 1} 步：{steps[step]}。罗盘可以随时转，五步只是阅读顺序。</p>
      <div className="split-layout">
        <div className="panel">
          <Compass mountain={mountain} onChange={(name) => { setMountain(name); if (follow) setManualTop(chartHouse(name).mountain.bearing); }} />
        </div>
        <div>
          <div className="section-title">
            <h2 className="serif">坐{house.mountain.name}向{house.facing.name} · {house.trigram}宅 · {house.group}宅</h2>
            <ResultActions
              text={`揆象户型 坐${house.mountain.name}向${house.facing.name} ${house.trigram}宅 ${house.group}\n${house.directions.map((item) => `${item.direction}${item.star}${item.luck}`).join(' ')}\n\n${readingText(readHouse(house, person.gua))}`}
              onExport={() => ref.current && void exportNode(ref.current, `揆象-户型-${house.mountain.name}.png`)}
            />
          </div>
          <div ref={ref}>
            <BrandCaption kicker="八宅" detail={`坐${house.mountain.name}向${house.facing.name}`} />
            <div className="facts">
              {person.gua && (
                <span className="fact">
                  命卦 <b>{person.gua.year} {person.gua.trigram}{person.gua.hosted ? '（五数寄宫）' : ''} · {person.gua.group}命</b>
                  {matched ? ' · 与宅同组' : ' · 与宅不同组'}
                </span>
              )}
              <span className="fact">{starYear} 流年 <b>{stars.centerName}入中</b></span>
            </div>
            {person.error && <div className="error">{person.error}</div>}
            <div className="house-grid">
              {PALACE_GRID.map((palace) => {
                const tri = directionTrigram(palace);
                const dir = house.directions.find((item) => item.trigram === tri);
                const fly = stars.byPalace[palace];
                if (!dir || palace === 5) {
                  return (
                    <article key={palace} className="hcell">
                      <div className="where">中宫</div>
                      <b>{stars.centerName}</b>
                    </article>
                  );
                }
                return (
                  <article key={palace} className={`hcell ${dir.luck === '吉' ? 'good' : 'bad'}`}>
                    <div className="where">{dir.direction} · {dir.trigram}</div>
                    <b className="serif">{dir.star}</b>
                    <div className="note">{dir.alias} · {dir.level} · {fly?.name}</div>
                  </article>
                );
              })}
            </div>
            <p className="note">八宅由坐山卦的爻变推出：变上爻生气，变初爻祸害，变中爻绝命，初中为天医，中上为五鬼，初上为六煞，三爻全变为延年。吉方落在与宅同组的四宫。命卦按农历年，五数男寄坤、女寄艮。流年飞星以年份各位数字相加定中宫，再顺飞。</p>
            <ReadingPanel reading={readHouse(house, person.gua)} />
          </div>
        </div>
      </div>
      <section className="panel">
        <div className="section-title">
          <h2 className="serif">户型叠盘</h2>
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
    </div>
  );
}
