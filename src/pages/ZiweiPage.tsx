import { useMemo, useRef, useState } from 'react';
import { useChartScroll } from '../lib/viewport.ts';
import { BirthForm } from '../components/BirthForm.tsx';
import { exportNode } from '../lib/export-png.ts';
import { profileProblems, profileToBirth } from '../lib/profile.ts';
import { ResultActions } from '../components/ResultActions.tsx';
import { BRANCH_GRID, chartZiwei, formatMutagen, listSihua, locateNamedStars, sanFangSiZheng, type PalaceView, type StarView, type ZiweiChart } from '../lib/ziwei.ts';
import { readZiwei } from '../lib/read-ziwei.ts';
import { readingText } from '../lib/reading.ts';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { useProfiles } from '../state.tsx';

function StarBits({ stars, major = false }: { stars: StarView[]; major?: boolean }) {
  return (
    <>
      {stars.map((star, index) => (
        <span className={major ? 'star serif' : 'mini'} key={`${star.name}${index}`}>
          {star.name}
          {star.brightness && <i className="bright">{star.brightness}</i>}
          {star.mutagen && <i className={`mu mu-${star.mutagen}`}>{star.mutagen}</i>}
        </span>
      ))}
    </>
  );
}

function ziweiText(chart: ZiweiChart): string {
  const sihua = listSihua(chart.palaces).map((item) => `${item.star}化${item.mutagen}在${item.palace}`).join(' ');
  return `揆象紫微 ${chart.fiveElements} 命宫${chart.soulPalace}\n生年四化 ${sihua}\n${chart.flow.year}流年 ${formatMutagen(chart.flow.mutagen)}`;
}

function PalaceCard({ palace, flow, decadal, triad, onPick }: { palace: PalaceView; flow: boolean; decadal: boolean; triad: boolean; onPick: () => void }) {
  const place = BRANCH_GRID[palace.branch] ?? { row: 1, col: 1 };
  return (
    <article
      className={`palace ${palace.name === '命宫' ? 'soul' : ''} ${flow ? 'flow' : ''} ${decadal ? 'decadal' : ''} ${triad ? 'triad' : ''}`}
      style={{ gridRow: place.row, gridColumn: place.col }}
      onClick={onPick}
    >
      <div className="majors">
        {palace.major.length > 0 ? <StarBits stars={palace.major} major /> : <span className="muted">无主星</span>}
      </div>
      <div className="minors">
        <StarBits stars={[...palace.minor, ...palace.adjective]} />
      </div>
      <div className="foot">
        <span>{palace.decadal[0]}–{palace.decadal[1]}</span>
        <b className="pname">{palace.name}{palace.isBody ? '·身' : ''}</b>
        <span className="serif">{palace.stem}{palace.branch}</span>
      </div>
    </article>
  );
}

export function ZiweiPage() {
  const { draft, patchDraft } = useProfiles();
  useChartScroll();
  const ref = useRef<HTMLDivElement>(null);
  const [flowYear, setFlowYear] = useState(() => new Date().getFullYear());
  const [fixLeap, setFixLeap] = useState(true);
  const [focus, setFocus] = useState('子');
  const result = useMemo(() => {
    if (profileProblems(draft).length) return { chart: null, error: '' };
    try {
      return { chart: chartZiwei(profileToBirth(draft), flowYear, fixLeap), error: '' };
    } catch (err) {
      return { chart: null, error: err instanceof Error ? err.message : '排盘失败' };
    }
  }, [draft, flowYear, fixLeap]);
  const chart = result.chart;

  return (
    <div className="kx-mock-ziwei workbench">
      <aside className="panel stack no-print">
        <h2 className="serif">出生信息</h2>
        <BirthForm value={draft} onChange={patchDraft}>
          <label className="field">
            流年
            <input type="number" value={flowYear} onChange={(e) => setFlowYear(Number(e.target.value))} />
          </label>
          <label className="check span-2">
            <input type="checkbox" checked={fixLeap} onChange={(e) => setFixLeap(e.target.checked)} />
            <span title="闰月前半个月归上月，后半个月归下月。">闰月分上下月</span>
          </label>
          <button type="button" className="hint" title="紫微按农历排，正月初一换年。夜子时若选算次日，23点之后按下一天排。">说明</button>
        </BirthForm>
      </aside>
      <div id="result">
        {result.error && <div className="error">{result.error}</div>}
        {chart && (
          <>
            <div className="section-title">
              <h2 className="serif">{chart.fiveElements} · 命宫{chart.soulPalace}</h2>
              <ResultActions text={`${ziweiText(chart)}\n\n${readingText(readZiwei(chart))}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-紫微-${draft.name}.png`)} />
            </div>
            <p className="note">紫微按农历安星，正月初一换年。八字以立春换年。夜子时若选算次日，23点后按下一天。两盘对照时先看这个口径。</p>
            <p className="phone-note">左右滑动查看十二宫。</p>
            <div className="ziwei-scroll" ref={ref}>
              <BrandCaption kicker="紫微斗数" detail={`${chart.solarDate} ${chart.time}`} />
              <div className="ziwei">
                {chart.palaces.map((palace, index) => (
                  <PalaceCard
                    key={palace.branch}
                    palace={palace}
                    flow={index === chart.flow.index}
                    decadal={index === chart.flow.decadalIndex}
                    triad={sanFangSiZheng(focus).includes(palace.branch)}
                    onPick={() => setFocus(palace.branch)}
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
                    <span>生年四化</span><b>{listSihua(chart.palaces).map((item) => `${item.star}化${item.mutagen}在${item.palace}`).join(' ')}</b>
                    <span>流年四化</span><b>{locateNamedStars(chart.palaces, chart.flow.mutagen).map((item) => `${item.star}化${item.mutagen}在${item.palace}`).join(' ')}</b>
                    <span>三方四正</span><b>{sanFangSiZheng(focus).join('')}</b>
                    <span>大限</span><b>{chart.flow.decadalStem}{chart.flow.decadalBranch} {formatMutagen(chart.flow.decadalMutagen)}</b>
                  </div>
                </div>
              </div>
              <ReadingPanel reading={readZiwei(chart)} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
