import { useMemo, useRef, useState } from 'react';
import { BirthForm } from '../components/BirthForm.tsx';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { BRANCH_GRID, chartZiwei, formatMutagen, type PalaceView, type StarView } from '../lib/ziwei.ts';
import { useProfiles } from '../state.tsx';

function Stars({ stars }: { stars: StarView[] }) {
  return (
    <>
      {stars.map((star) => (
        <div className="star-row" key={`${star.name}${star.mutagen}`}>
          <span className="star serif">{star.name}<span className="bright">{star.brightness}</span></span>
          {star.mutagen && <span className={`mu-${star.mutagen}`}>{star.mutagen}</span>}
        </div>
      ))}
    </>
  );
}

function PalaceCard({ palace, flow, decadal }: { palace: PalaceView; flow: boolean; decadal: boolean }) {
  const place = BRANCH_GRID[palace.branch] ?? { row: 1, col: 1 };
  return (
    <article
      className={`palace ${palace.name === '命宫' ? 'soul' : ''} ${flow ? 'flow' : ''}`}
      style={{ gridRow: place.row, gridColumn: place.col, outline: decadal ? '1px solid rgba(196,164,106,.45)' : undefined }}
    >
      <div className="head">
        <b className="pname">{palace.name}{palace.isBody ? ' · 身' : ''}</b>
        <span className="serif">{palace.stem}{palace.branch}</span>
      </div>
      <Stars stars={palace.major} />
      <Stars stars={palace.minor} />
      <div className="sub">
        <span>{palace.adjective.slice(0, 4).map((star) => star.name).join(' ')}</span>
        <span>{palace.changsheng}</span>
      </div>
      <div className="sub">
        <span>大限 {palace.decadal[0]}–{palace.decadal[1]}</span>
        <span>{palace.decadalStem}{palace.decadalBranch}</span>
      </div>
    </article>
  );
}

export function ZiweiPage() {
  const { draft, patchDraft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [flowYear, setFlowYear] = useState(() => new Date().getFullYear());
  const [fixLeap, setFixLeap] = useState(true);
  const result = useMemo(() => {
    try {
      return { chart: chartZiwei(profileToBirth(draft), flowYear, fixLeap), error: '' };
    } catch (err) {
      return { chart: null, error: err instanceof Error ? err.message : '排盘失败' };
    }
  }, [draft, flowYear, fixLeap]);
  const chart = result.chart;

  return (
    <div className="page">
      <aside className="panel stack">
        <BirthForm value={draft} onChange={patchDraft} />
        <label className="field">
          流年
          <input type="number" value={flowYear} onChange={(e) => setFlowYear(Number(e.target.value))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={fixLeap} onChange={(e) => setFixLeap(e.target.checked)} />
          闰月按月中前后分割
        </label>
        <p className="note">紫微按农历年与农历月安星，年界是正月初一，和八字的立春年柱可能差几天。晚子时跟随命主里的开关：算次日时与 iztro 的 forward 相同。</p>
      </aside>
      <div>
        {result.error && <div className="error">{result.error}</div>}
        {chart && (
          <>
            <div className="section-title">
              <h2 className="serif">{chart.fiveElements} · 命宫{chart.soulPalace}</h2>
              <button className="btn-line" onClick={() => ref.current && void exportNode(ref.current, `揆象-紫微-${draft.name}.png`)}>导出图片</button>
            </div>
            <div className="ziwei-scroll" ref={ref}>
              <div className="caption"><b className="serif">揆象</b><span>紫微斗数</span><span>{chart.solarDate} {chart.time}</span></div>
              <div className="ziwei">
                {chart.palaces.map((palace, index) => (
                  <PalaceCard
                    key={palace.branch}
                    palace={palace}
                    flow={index === chart.flow.index}
                    decadal={index === chart.flow.decadalIndex}
                  />
                ))}
                <div className="center-card">
                  <div className="note">{draft.name} · {draft.gender === 'male' ? '男' : '女'} · {chart.zodiac}</div>
                  <h3 className="serif">{chart.fiveElements}</h3>
                  <div className="kv">
                    <span>农历</span><b>{chart.lunarDate}</b>
                    <span>四柱</span><b className="serif">{chart.chineseDate}</b>
                    <span>时辰</span><b>{chart.time} {chart.timeRange}</b>
                    <span>命主</span><b>{chart.soul}</b>
                    <span>身主</span><b>{chart.body}</b>
                    <span>命宫</span><b>{chart.soulPalace}</b>
                    <span>身宫</span><b>{chart.bodyBranch}</b>
                    <span>{chart.flow.year}流年</span><b>{chart.flow.stem}{chart.flow.branch}</b>
                    <span>流年四化</span><b>{formatMutagen(chart.flow.mutagen)}</b>
                    <span>大限</span><b>{chart.flow.decadalStem}{chart.flow.decadalBranch} {formatMutagen(chart.flow.decadalMutagen)}</b>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
