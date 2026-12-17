import { useEffect, useMemo, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { useChartScroll } from '../lib/viewport.ts';
import { BirthForm } from '../components/BirthForm.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { chartBazi, type BaziChart, type Pillar } from '../lib/bazi.ts';
import { crossRead } from '../lib/cross.ts';
import { chartZiwei } from '../lib/ziwei.ts';
import { readBazi } from '../lib/read-bazi.ts';
import { readingText } from '../lib/reading.ts';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { exportNode } from '../lib/export-png.ts';
import { lifePalaceBranch, minorLimit } from '../lib/life-pace.ts';
import { profileProblems, profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { BaziFigures } from '../components/BaziFigures.tsx';
import { ChartBoard, ChartSkeleton } from '../components/ChartBoard.tsx';
import './bazi.css';

const GAN: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };

function baziText(chart: BaziChart): string {
  const pillars = chart.pillars.map((pillar) => `${pillar.label}${pillar.ganZhi} ${pillar.shiShen} ${pillar.naYin} 藏干${pillar.hide.map((item) => item.gan + item.shiShen).join('')}`).join('\n');
  const yun = chart.daYun.filter((row) => row.ganZhi).map((row) => `${row.ganZhi} ${row.startAge}-${row.endAge}岁`).join(' ');
  return [`揆象八字 ${chart.lunarText}`, pillars, `神煞 ${chart.shenSha.map((item) => item.name).join(' ')}`, `喜用 ${chart.strength.favored.join('')}`, `大运 ${yun}`].join('\n');
}

function PillarCard({ pillar }: { pillar: Pillar }) {
  return (
    <article className="pillar">
      <div className="role">{pillar.label}</div>
      <div className={`ganzhi serif el-${GAN[pillar.gan]}`}>{pillar.gan}</div>
      <div className={`ganzhi serif el-${ZHI[pillar.zhi]}`}>{pillar.zhi}</div>
      <div className="shishen">{pillar.shiShen}</div>
      <div className="hide-line">
        {pillar.hide.map((item) => (
          <div key={item.gan}>{item.gan} {item.shiShen}</div>
        ))}
      </div>
      <div className="hide-line">{pillar.naYin}</div>
      <div className="hide-line">长生 {pillar.diShi}</div>
      <div className="hide-line">空亡 {pillar.xunKong}</div>
    </article>
  );
}

export function BaziPage() {
  const { draft, patchDraft } = useProfiles();
  useChartScroll();
  const ref = useRef<HTMLDivElement>(null);
  const [ritual, setRitual] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (!ritual) return;
    const id = window.setTimeout(() => setRitual(false), 700);
    return () => window.clearTimeout(id);
  }, [ritual]);
  const [picked, setPicked] = useState<number | null>(null);
  const [focus, setFocus] = useState('事业');
  const [agreeChart, setAgreeChart] = useState(false);
  const [agreePrivate, setAgreePrivate] = useState(false);
  const problems = profileProblems(draft);
  const result = useMemo(() => {
    if (profileProblems(draft).length) return { chart: null, error: '' };
    try {
      return { chart: chartBazi(profileToBirth(draft)), error: '' };
    } catch (err) {
      return { chart: null, error: err instanceof Error ? err.message : '排盘失败' };
    }
  }, [draft]);
  const chart = result.chart;
  const year = new Date().getFullYear();
  const auto = chart?.daYun.find((row) => row.ganZhi && year >= row.startYear && year <= row.endYear)?.index ?? 1;
  const current = chart?.daYun.find((row) => row.index === (picked ?? auto)) ?? chart?.daYun[1];
  const maxScore = chart ? Math.max(...Object.values(chart.strength.scores), 1) : 1;
  const cross = useMemo(() => {
    if (!chart) return null;
    try {
      return crossRead(chart, chartZiwei(profileToBirth(draft), year));
    } catch {
      return null;
    }
  }, [chart, draft, year]);

  return (
    <div className="pg-bazi">
      <header className="ph">
        <div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>八字</b></div>
        <div className="tt"><h1>八字</h1><SealMark char="命" /></div>
        <div className="sub">看旺衰、格局和这十年的主题</div>
        <div className="rule"><i /><s /><i /></div>
      </header>
      <main className="wrap">
        <div className="row">
          <section className="panel c2">
            <div className="ptitle"><h2>填写信息</h2></div>
            <div className="frow">
              <div className="f c1"><label>命例</label><div className="in sel">{draft.name || '未命名'} · {draft.gender === 'male' ? '男' : '女'} · {draft.year}-{draft.month}-{draft.day}</div></div>
              <div className="f c2"><label>本次关注方向</label><div className="pills" role="radiogroup" aria-label="本次关注方向">
                {['事业', '感情', '健康', '学业', '财运'].map((item) => <button key={item} type="button" className={focus === item ? 'pill on' : 'pill'} aria-pressed={focus === item} onClick={() => setFocus(item)}>{item}</button>)}
              </div></div>
            </div>
            <p className="note" style={{ margin: '8px 0 20px' }}>{draft.cityId ? '出生地已选，可在个人档案里改。' : '出生地未选，可继续填写。'}</p>
            <BirthForm variant="mock" value={draft} onChange={patchDraft} />
            <div className="pg-bazi-consent"><div className="pg-bazi-checks">
              <label className="ck"><i className={agreeChart ? 'on' : ''} /><input type="checkbox" checked={agreeChart} onChange={(event) => setAgreeChart(event.target.checked)} />我知道这是文化推演，不是诊断或决策</label>
              <label className="ck"><i className={agreePrivate ? 'on' : ''} /><input type="checkbox" checked={agreePrivate} onChange={(event) => setAgreePrivate(event.target.checked)} />出生时间只在这台浏览器里排盘</label>
            </div>
              <button className="btn p" type="button" onClick={() => document.getElementById('result')?.scrollIntoView({ block: 'start' })}>开始解读</button></div>
            {problems.length > 0 && <p className="note" style={{ marginTop: 12 }}>{problems.join('，')}</p>}
          </section>
          <aside className="pg-bazi-rail">
            <section className="panel pg-bazi-profile">
              <div className="ptitle"><h2>个人档案</h2></div>
              <dl className="kv pg-bazi-profile-kv"><dt>命例</dt><dd>{draft.name || '未署名'} · {draft.gender === 'male' ? '男' : '女'}</dd><dt>生辰</dt><dd>{draft.year}-{draft.month}-{draft.day} {draft.hour}:{String(draft.minute).padStart(2, '0')}</dd>{chart && <><dt>四柱</dt><dd>{chart.pillars.map((pillar) => pillar.ganZhi).join(' ')}</dd></>}</dl>
              <div className="pg-bazi-profile-label">导出</div>
              {chart ? <div className="sharecard pg-bazi-profile-share"><div className="seal">揆象</div><div><div className="hd">八字</div><div className="note">{chart.clockText}</div></div></div> : <p className="note pg-bazi-profile-share">完成出生信息后可导出命盘。</p>}
              <div className="pg-bazi-profile-actions">
                {chart && <ResultActions text={baziText(chart) + '\n\n' + readingText(readBazi(chart))} onExport={() => ref.current && void exportNode(ref.current, '揆象-八字-' + draft.name + '.png')} />}
                <button className="btn g wide" type="button" onClick={() => { window.history.pushState(null, '', '/records'); window.dispatchEvent(new PopStateEvent('popstate')); }}>去档案改生辰</button>
              </div>
              <p className="note pg-bazi-profile-note">勾选上方两项后可展开文字解读。</p>
            </section>
          </aside>
        </div>
        {chart && !ritual && <div className="row pg-bazi-energy"><ChartBoard chart={chart} year={year} slot="energy" /><div className="pg-bazi-ten-gods bazi-side"><BaziFigures chart={chart} /></div></div>}
        <section className="stack" id="result">
          {draft.id === 'sample-1990' && problems.length === 0 && <p className="note">这是校验示例，不是你的命盘。改成自己的时间后，盘会跟着变。</p>}
          {problems.length > 0 && <div className="empty"><p>命例还没填完整，盘面先不画。{problems.join('，')}</p></div>}
          {result.error && <div className="error">{result.error}</div>}
          {chart && ritual && <ChartSkeleton />}
          {chart && !ritual && <section className="panel">
            <div className="ptitle"><h2>{draft.name} · {chart.lunarText} · {focus}</h2><ResultActions text={baziText(chart) + '\n\n' + readingText(readBazi(chart))} onExport={() => ref.current && void exportNode(ref.current, '揆象-八字-' + draft.name + '.png')} /></div>
            <div ref={ref}><BrandCaption kicker="八字" detail={chart.clockText} />
              <dl className="kv"><dt>钟表时间</dt><dd>{chart.clockText}</dd><dt>排盘用时</dt><dd>{chart.solarText}</dd>{chart.deltaMinutes != null && <><dt>真太阳时</dt><dd>{chart.deltaMinutes > 0 ? '加' : '减'} {Math.abs(chart.deltaMinutes)} 分钟</dd></>}<dt>夜子时</dt><dd>{chart.ziHour === 'same-day' ? '日柱算当天' : '日柱算次日'}</dd><dt>日空</dt><dd>{chart.dayXunKong}</dd></dl>
              <div className="pills pg-bazi-tags">{chart.shenSha.map((item) => <span className="tag" key={item.name}>{item.name} · {item.where}</span>)}</div>
              <div className="pg-bazi-pillars">{chart.pillars.map((pillar) => <PillarCard key={pillar.key} pillar={pillar} />)}</div>
              <section className="panel pg-bazi-strength"><div className="ptitle"><h2>{chart.strength.dayMaster}{chart.strength.dayElement} · {chart.strength.label} · {chart.strength.score}分</h2></div>
                {(Object.keys(chart.strength.scores) as Array<keyof typeof chart.strength.scores>).map((el) => <div className="br" key={el}><span className={'el-' + el}>{el}</span><div className="bar"><i style={{ width: (chart.strength.scores[el] / maxScore) * 100 + '%', background: 'currentColor' }} /></div><b>{chart.strength.scores[el]}</b></div>)}
                <p className="note">{chart.strength.deLing ? '得令' : '失令'} · {chart.strength.deShi ? '得势' : '失势'} · {chart.strength.deSheng ? '得生' : '不得生'} · {chart.strength.deDi ? '得地' : '失地'} · 通根{chart.strength.roots}</p><p className="note">{chart.strength.useful.map((item) => item.role + item.element + '（' + item.reason + '）').join(' ')}</p><p className="note">喜用 {chart.strength.favored.join('、')}。忌 {chart.strength.avoid.join('、')}。{chart.strength.bridge} {chart.strength.note}</p>
              </section>
              <section className="panel pg-bazi-yun"><div className="ptitle"><h2>大运 · {chart.yunLabel}</h2><span className="rt">命宫 {lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? '')} · 小限 {minorLimit(lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? ''), Math.max(1, year - draft.year), draft.gender)}</span></div><p className="note">出生后{chart.start.years}年{chart.start.months}个月{chart.start.days}天{chart.start.hours}小时起运，约 {chart.start.solarText}</p>
                <div className="pills">{chart.daYun.map((row) => <button key={row.index} type="button" className={row.index === current?.index ? 'pill on' : 'pill'} aria-pressed={row.index === current?.index} onClick={() => setPicked(row.index)}>{row.ganZhi || '童限'} · {row.startAge}–{row.endAge}岁 · {row.startYear}</button>)}</div>
                {current && <table className="t"><thead><tr><th>流年</th><th>岁</th><th>干支</th></tr></thead><tbody>{current.liuNian.map((row) => <tr key={row.year} className={row.year === year ? 'is-now' : ''}><td>{row.year}</td><td>{row.age}</td><td>{row.ganZhi}</td></tr>)}</tbody></table>}
              </section>
              {cross && <section className="panel pg-bazi-cross"><h2 className="serif">八字与紫微 · 置信度 {cross.confidence}</h2><p className="note">{cross.note}</p>{cross.dims.map((item) => <p key={item.name}><b>{item.name}</b> {item.agree ? '可信度高' : '不确定'}。八字：{item.bazi}。紫微：{item.ziwei}。</p>)}</section>}
              {agreeChart && agreePrivate ? <ReadingPanel reading={readBazi(chart)} /> : <p className="note">勾选上方两项后可展开文字解读。</p>}
            </div>
          </section>}
          {chart && !ritual && <ChartBoard chart={chart} year={year} slot="rest" />}
        </section>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
