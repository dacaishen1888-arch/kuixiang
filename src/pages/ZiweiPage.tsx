import { useMemo, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { useChartScroll } from '../lib/viewport.ts';
import { BirthForm } from '../components/BirthForm.tsx';
import { exportNode } from '../lib/export-png.ts';
import { profileProblems, profileToBirth } from '../lib/profile.ts';
import { ResultActions } from '../components/ResultActions.tsx';
import { BRANCH_GRID, chartZiwei, formatMutagen, listSihua, locateNamedStars, sanFangSiZheng, type PalaceView, type StarView, type ZiweiChart } from '../lib/ziwei.ts';
import { readZiwei } from '../lib/read-ziwei.ts';
import { readingText } from '../lib/reading.ts';
import { useProfiles } from '../state.tsx';
import './ziwei.css';

function StarBits({ stars, major = false }: { stars: StarView[]; major?: boolean }) {
  return (
    <>
      {stars.map((star, index) => (
        <span className={major ? 'star serif' : 'mini'} key={`${star.name}${index}`}>
          {star.name}
          {star.brightness && <i className="bright">{star.brightness}</i>}
          {star.mutagen && <i className="hua">{star.mutagen}</i>}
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
      className={`zc ${palace.name === '命宫' ? 'ming' : ''} ${flow ? 'flow' : ''} ${decadal ? 'decadal' : ''} ${triad ? 'triad' : ''}`}
      style={{ gridRow: place.row, gridColumn: place.col }}
      onClick={onPick}
    >
      <div className="zm">
        {palace.major.length > 0 ? <StarBits stars={palace.major} major /> : <span className="muted">无主星</span>}
      </div>
      <div className="zn">
        <StarBits stars={[...palace.minor, ...palace.adjective]} />
      </div>
      <div className="zf">
        <span>{palace.decadal[0]}–{palace.decadal[1]}</span>
        <b className="zp">{palace.name}{palace.isBody ? '·身' : ''}</b>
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

  const reading = chart ? readZiwei(chart) : null;
  return (
    <div className="pg-ziwei">
      <header className="ph">
        <div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>紫微</b></div>
        <div className="tt"><h1>紫微</h1><SealMark char="星" /></div>
        <div className="sub">看十二宫和四化落在哪里</div>
        <div className="rule"><i /><s /><i /></div>
      </header>
      <main className="wrap">
        <section className="panel ziwei-profile">
          <div className="ptitle"><h2>出生信息</h2></div>
          <BirthForm variant="mock" value={draft} onChange={patchDraft}>
            <div className="frow" style={{ marginTop: 16 }}>
              <div className="f" style={{ maxWidth: 240 }}><label>流年</label><div className="in"><input type="number" value={flowYear} onChange={(event) => setFlowYear(Number(event.target.value))} /><span className="u">年</span></div></div>
              <div className="f" style={{ flex: 3 }}><label>说明</label><div className="note" style={{ paddingTop: 8 }}>紫微按农历排星，正月初一换年。夜子时按所选日柱规则排盘。</div></div>
            </div>
            <div style={{ marginTop: 16 }}><label className="ck"><input type="checkbox" checked={fixLeap} onChange={(event) => setFixLeap(event.target.checked)} /><span>闰月分上、下月</span></label></div>
          </BirthForm>
        </section>
        <section className="panel ziwei-result" id="result">
          {result.error && <div className="error">{result.error}</div>}
          {chart && <>
            <div className="ptitle"><h2>{chart.fiveElements} · 命宫 {chart.soulPalace}</h2><ResultActions text={ziweiText(chart) + '\n\n' + readingText(reading!)} onExport={() => ref.current && void exportNode(ref.current, '揆象-紫微-' + draft.name + '.png')} /></div>
            <div className="note ziwei-note">紫微按农历安星，正月初一换年。八字以立春换年。夜子时依出生信息排盘，建议按相同口径对照。</div>
            <div className="phone-note">左右滑动查看十二宫。</div>
            <div className="ziwei-scroll"><div className="zg" ref={ref}>
              {chart.palaces.map((palace, index) => <PalaceCard key={palace.branch} palace={palace} flow={index === chart.flow.index} decadal={index === chart.flow.decadalIndex} triad={sanFangSiZheng(focus).includes(palace.branch)} onPick={() => setFocus(palace.branch)} />)}
              <section className="zcen">
                <div className="ziwei-center-head"><div><div className="note">命盘 · 紫微斗数</div><div className="hd">{chart.fiveElements}</div></div><div className="note ziwei-center-meta">{draft.name} · {draft.gender === 'male' ? '男' : '女'} · {chart.zodiac}<br />{draft.year}-{draft.month}-{draft.day} · {chart.time}</div></div>
                <dl className="kv ziwei-kv">
                  <dt>农历</dt><dd>{chart.lunarDate}</dd><dt>时辰</dt><dd>{chart.time} {chart.timeRange}</dd>
                  <dt>四柱</dt><dd>{chart.chineseDate}</dd><dt>{chart.flow.year}流年</dt><dd>{chart.flow.stem}{chart.flow.branch}</dd>
                  <dt>命主</dt><dd>{chart.soul}</dd><dt>身主</dt><dd>{chart.body}</dd>
                  <dt>命宫</dt><dd>{chart.soulPalace}</dd><dt>身宫</dt><dd>{chart.bodyBranch}</dd>
                  <dt>三方四正</dt><dd>{sanFangSiZheng(focus).join('')}</dd><dt>大限</dt><dd>{chart.flow.decadalStem}{chart.flow.decadalBranch} {formatMutagen(chart.flow.decadalMutagen)}</dd>
                </dl>
                <div className="ziwei-center-sihua"><span className="muted">生年四化</span><span>{listSihua(chart.palaces).map((item) => `${item.star}化${item.mutagen}在${item.palace}`).join('、')}</span><span className="muted">流年四化</span><span>{locateNamedStars(chart.palaces, chart.flow.mutagen).map((item) => `${item.star}化${item.mutagen}在${item.palace}`).join('、')}</span><span className="muted">焦点宫位</span><span>{chart.palaces.find((palace) => palace.branch === focus)?.name ?? focus}</span></div>
              </section>
            </div></div>
          </>}
        </section>
        {chart && <><div className="secdiv"><i /><b>解读</b><i /></div><div className="read">
          {reading!.blocks.map((item) => <article key={item.id} className={`rb${item.id === 'palaces' || item.id === 'remedy' ? ' full' : ''}${item.id === 'remedy' ? ' acc' : ''}`}><h3>{item.title}</h3>{item.body.map((line, index) => <p key={`${item.id}-${index}`}>{line}</p>)}</article>)}
        </div><div className="ref">紫微斗数文化参考</div></>}
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
