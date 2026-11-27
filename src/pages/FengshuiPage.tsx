import { useMemo, useRef, useState } from 'react';
import { Compass } from '../components/Compass.tsx';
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

  return (
    <div className="stack">
      <div className="page">
        <div className="panel">
          <Compass mountain={mountain} onChange={(name) => { setMountain(name); if (follow) setManualTop(chartHouse(name).mountain.bearing); }} />
        </div>
        <div>
          <div className="section-title">
            <h2 className="serif">坐{house.mountain.name}向{house.facing.name} · {house.trigram}宅 · {house.group}宅</h2>
            <button className="btn-line" onClick={() => ref.current && void exportNode(ref.current, `揆象-户型-${house.mountain.name}.png`)}>导出图片</button>
          </div>
          <div ref={ref}>
            <div className="caption"><b className="serif">揆象</b><span>八宅</span><span>坐{house.mountain.name}向{house.facing.name}</span></div>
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
            <p className="note">八宅由坐山卦的爻变推出：变上爻生气，变初爻祸害，变中爻绝命，初中为天医，中上为五鬼，初上为六煞，三爻全变为延年。吉方落在与宅同组的四宫。命卦按农历年，五数男寄坤、女寄艮。流年飞星以年份数字根定中宫，再顺飞。</p>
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
          <label className="btn-ghost" style={{ width: 'fit-content' }}>
            选择户型图
            <input hidden type="file" accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setImage(String(reader.result));
              reader.readAsDataURL(file);
            }} />
          </label>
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
        <div className="plan-stage" style={{ marginTop: 12 }}>
          {image ? <img src={image} alt="户型图" /> : <div className="empty-plan">放入平面图后，八方格会叠在图上，可转动使坐方对准房屋后方。</div>}
          <svg className="overlay" viewBox="0 0 100 100" style={{ opacity: image ? opacity : 0.9 }}>
            {DIRECTION_ORDER.map((dir) => {
              const star = house.directions.find((item) => item.trigram === dir.trigram);
              const [x, y] = polar(50, 50, 34, dir.bearing, top);
              return (
                <g key={dir.trigram}>
                  <line x1="50" y1="50" x2={polar(50, 50, 48, dir.bearing - 22.5, top)[0]} y2={polar(50, 50, 48, dir.bearing - 22.5, top)[1]} stroke="#e6d3a8" strokeWidth="0.4" />
                  <text x={x} y={y} textAnchor="middle" fill={star?.luck === '吉' ? '#d7efe0' : '#f0c2ba'} fontSize="4.2">
                    {dir.direction} {star?.star}
                  </text>
                </g>
              );
            })}
            <circle cx="50" cy="50" r="48" fill="none" stroke="#c4a46a" strokeWidth="0.4" />
          </svg>
        </div>
        <p className="note">命主属{person.gua ? `${person.gua.group}（${houseGroup(person.gua.trigram)}）` : '—'}。图片只留在本次页面，不写入命主存档。</p>
      </section>
    </div>
  );
}
