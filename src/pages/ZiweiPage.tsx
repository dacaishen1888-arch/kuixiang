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
import './ziwei.css';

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
    <div className="pg-ziwei">
      <div className="nav" aria-hidden="true" />
      <header className="ph">
        <div className="bc">首页 · <b>紫微</b></div>
        <div className="tt"><h1>紫微</h1><div className="seal">星</div></div>
        <div className="sub">以农历安星，观命宫与十二宫格局</div>
        <div className="rule"><i /><s /><i /></div>
      </header>
      <main className="wrap">
        <section className="panel">
          <div className="ptitle"><h2>出生信息</h2></div>
          <BirthForm value={draft} onChange={patchDraft}>
            <label className="field">流年<input type="number" value={flowYear} onChange={(event) => setFlowYear(Number(event.target.value))} /></label>
            <label className="check span-2"><input type="checkbox" checked={fixLeap} onChange={(event) => setFixLeap(event.target.checked)} /><span>闰月分上、下月</span></label>
            <p className="note">紫微按农历排星，正月初一换年。夜子时按所选日柱规则排盘。</p>
          </BirthForm>
        </section>
        <section className="panel" id="result">
          {result.error && <div className="error">{result.error}</div>}
          {chart && <>
            <div className="ptitle"><h2>{chart.fiveElements} · 命宫 {chart.soulPalace}</h2><ResultActions text={ziweiText(chart) + '\n\n' + readingText(readZiwei(chart))} onExport={() => ref.current && void exportNode(ref.current, '揆象-紫微-' + draft.name + '.png')} /></div>
            <p className="note">紫微按农历安星，正月初一换年。八字以立春换年。夜子时依出生信息排盘，建议按相同口径对照。</p>
            <div className="phone-note">左右滑动查看十二宫。</div>
            <div className="ziwei-scroll" ref={ref}>
              <BrandCaption kicker="紫微斗数" detail={chart.solarDate + ' ' + chart.time} />
              <div className="ziwei">
                {chart.palaces.map((palace, index) => (
                  <PalaceCard key={palace.branch} palace={palace} flow={index === chart.flow.index} decadal={index === chart.flow.decadalIndex} triad={sanFangSiZheng(focus).includes(palace.branch)} onPick={() => setFocus(palace.branch)} />
                ))}
                <div className="center-card">
                  <div className="note">{draft.name} · {draft.gender === 'male' ? '男' : '女'} · {chart.zodiac}</div>
                  <h3 className="serif">{chart.fiveElements}</h3>
                  <dl className="kv">
                    <dt>农历</dt><dd>{chart.lunarDate}</dd><dt>四柱</dt><dd className="serif">{chart.chineseDate}</dd>
                    <dt>时辰</dt><dd>{chart.time} {chart.timeRange}</dd><dt>命主</dt><dd>{chart.soul}</dd>
                    <dt>身主</dt><dd>{chart.body}</dd><dt>命宫</dt><dd>{chart.soulPalace}</dd>
                    <dt>身宫</dt><dd>{chart.bodyBranch}</dd><dt>{chart.flow.year}流年</dt><dd>{chart.flow.stem}{chart.flow.branch}</dd>
                    <dt>生年四化</dt><dd>{listSihua(chart.palaces).map((item) => item.star + '化' + item.mutagen + '在' + item.palace).join(' ')}</dd>
                    <dt>流年四化</dt><dd>{locateNamedStars(chart.palaces, chart.flow.mutagen).map((item) => item.star + '化' + item.mutagen + '在' + item.palace).join(' ')}</dd>
                    <dt>三方四正</dt><dd>{sanFangSiZheng(focus).join('')}</dd>
                    <dt>大限</dt><dd>{chart.flow.decadalStem}{chart.flow.decadalBranch} {formatMutagen(chart.flow.decadalMutagen)}</dd>
                  </dl>
                </div>
              </div>
              <ReadingPanel reading={readZiwei(chart)} />
            </div>
          </>}
        </section>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
