import { useEffect, useMemo, useRef, useState } from 'react';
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
    <div className="kx-mock-bazi bazi-page">
      <section className="bazi-studio">
      <aside className="panel no-print bazi-form-card">
        <div className="stack">
          <h2 className="serif">填写信息</h2>
          <p>{draft.name || '未命名'} · {draft.gender === 'male' ? '男' : '女'} · {draft.year}-{draft.month}-{draft.day}</p>
          <p className="note">{draft.cityId ? '出生地已选，可在个人档案里改。' : '出生地未选。'}</p>
          <div className="field">本次关注方向
            <div className="mx-pills" role="radiogroup" aria-label="本次关注方向">
              {['事业', '感情', '健康', '学业', '财运'].map((item) => (
                <button key={item} type="button" className={focus === item ? 'on' : ''} onClick={() => setFocus(item)}>{item}</button>
              ))}
            </div>
          </div>
        </div>
        <BirthForm value={draft} onChange={patchDraft} />
        <label className="check"><input type="checkbox" checked={agreeChart} onChange={(event) => setAgreeChart(event.target.checked)} />我知道这是文化推演，不是诊断或决策。</label>
        <label className="check"><input type="checkbox" checked={agreePrivate} onChange={(event) => setAgreePrivate(event.target.checked)} />出生时间只在这台浏览器里排盘。</label>
        <div className="bazi-go-row">
          <button className="btn gold bazi-go" type="button" onClick={() => document.getElementById('result')?.scrollIntoView({ block: 'start' })}>开始解读</button>
        </div>
      </aside>
      <div className="bazi-side">
        <div className="bazi-rail">
        <article className="panel archive-guide">
          <h2 className="serif">个人档案</h2>
          <p>命例 {draft.name || '未署名'} · {draft.gender === 'male' ? '男' : '女'}</p>
          <p>生辰 {draft.year}-{draft.month}-{draft.day} {draft.hour}:{String(draft.minute).padStart(2, '0')}</p>
          <button className="btn line" type="button" onClick={() => { window.history.pushState(null, '', '/records'); window.dispatchEvent(new PopStateEvent('popstate')); }}>去档案改生辰</button>
        </article>
        {chart && (
          <article className="panel export-card">
            <h2 className="serif">导出</h2>
            <ResultActions text={`${baziText(chart)}\n\n${readingText(readBazi(chart))}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-八字-${draft.name}.png`)} />
            <p className="note">勾选上面两处之后，再展开文字解读。</p>
          </article>
        )}
        </div>
        {chart && <BaziFigures chart={chart} />}
      </div>
      {chart && !ritual && <ChartBoard chart={chart} year={year} slot="energy" />}
      </section>
      <div className="stack chart-shell" id="result">
        {draft.id === 'sample-1990' && problems.length === 0 && <p className="note">这是校验示例，不是你的命盘。改成自己的时间后，盘会跟着变。</p>}
        {problems.length > 0 && <div className="empty-state"><p>命例还没填完整，盘面先不画。{problems.join('；')}</p></div>}
        {result.error && <div className="error">{result.error}</div>}
        {chart && ritual && <ChartSkeleton />}
        {chart && !ritual && <ChartBoard chart={chart} year={year} slot="rest" />}
        <div className="side-notes">
          <article className="panel"><h2 className="serif">解读会包含</h2><p>四柱信息与口轻确认。五行十神结构。大运流年。你选的「{focus}」落在盘上。</p></article>
          <article className="panel"><h2 className="serif">隐私保护</h2><p>出生时间只在这台浏览器里排盘，不会在页面公开。</p></article>
        </div>
        {chart && !ritual && (
          <>
            <div className="section-title">
              <h2 className="serif">{draft.name} · {chart.lunarText} · {focus}</h2>
              <ResultActions text={`${baziText(chart)}\n\n${readingText(readBazi(chart))}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-八字-${draft.name}.png`)} />
            </div>
            <div ref={ref}>
              <BrandCaption kicker="八字" detail={chart.clockText} />
              <div className="facts">
                <span className="fact">钟表时 <b>{chart.clockText}</b></span>
                <span className="fact">排盘用时 <b>{chart.solarText}</b></span>
                {chart.deltaMinutes != null && <span className="fact">真太阳时 {chart.deltaMinutes > 0 ? '加' : '减'} <b>{Math.abs(chart.deltaMinutes)} 分钟</b></span>}
                <span className="fact">{chart.ziHour === 'same-day' ? '夜子时日柱算当天' : '夜子时日柱算次日'}</span>
                <span className="fact">日空 <b>{chart.dayXunKong}</b></span>
              </div>
              <div className="chips">{chart.shenSha.map((item) => <span className="chip" key={item.name}>{item.name} · {item.where}</span>)}</div>
              <div className="pillars">
                {chart.pillars.map((pillar) => <PillarCard key={pillar.key} pillar={pillar} />)}
              </div>
              <div className="panel score-card">
                <h2 className="serif">{chart.strength.score}</h2>
                <p>{chart.strength.dayMaster}{chart.strength.dayElement} · {chart.strength.label}</p>
              </div>
              <div className="panel mt">
                <div className="section-title">
                  <h2 className="serif">{chart.strength.dayMaster}{chart.strength.dayElement} · {chart.strength.label} · {chart.strength.score}分</h2>
                  <span className="note">{chart.strength.deLing ? '得令' : '失令'} · {chart.strength.deShi ? '得势' : '失势'} · {chart.strength.deSheng ? '得生' : '不得生'} · {chart.strength.deDi ? '得地' : '失地'} · 通根{chart.strength.roots}</span>
                </div>
                <div className="bars">
                  {(Object.keys(chart.strength.scores) as Array<keyof typeof chart.strength.scores>).map((el) => (
                    <div className="bar-row" key={el}>
                      <span className={`el-${el}`}>{el}</span>
                      <div className="track"><span className={`el-${el}`} style={{ width: `${(chart.strength.scores[el] / maxScore) * 100}%`, background: 'currentColor' }} /></div>
                      <span>{chart.strength.scores[el]}</span>
                    </div>
                  ))}
                </div>
                <p className="note">{chart.strength.useful.map((item) => `${item.role}${item.element}：${item.reason}`).join(' ')}</p>
                <p className="note">喜用 {chart.strength.favored.join('、')}。忌 {chart.strength.avoid.join('、')}。{chart.strength.bridge} {chart.strength.note}</p>
              </div>
              <div className="panel mt">
                <div className="section-title">
                  <h2 className="serif">大运 · {chart.yunLabel}</h2>
                  <span className="note">命宫 {lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? '')} · 小限 {minorLimit(lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? ''), Math.max(1, year - draft.year), draft.gender)}</span>
                  <span className="note">出生后 {chart.start.years}年{chart.start.months}个月{chart.start.days}天{chart.start.hours}小时起运，约 {chart.start.solarText}</span>
                </div>
                <div className="dayun">
                  {chart.daYun.map((row) => (
                    <button key={row.index} className={row.index === current?.index ? 'on' : ''} onClick={() => setPicked(row.index)}>
                      <div className="serif">{row.ganZhi || '童限'}</div>
                      <div className="note">{row.startAge}–{row.endAge}岁</div>
                      <div className="note">{row.startYear}</div>
                    </button>
                  ))}
                </div>
                {current && (
                  <table className="table">
                    <thead><tr><th>流年</th><th>岁</th><th>干支</th></tr></thead>
                    <tbody>
                      {current.liuNian.map((row) => (
                        <tr key={row.year} className={row.year === year ? 'is-now' : ''}><td>{row.year}</td><td>{row.age}</td><td className="serif">{row.ganZhi}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {cross && (
                <section className="panel mt">
                  <h2 className="serif">八字与紫微 · 置信度{cross.confidence}</h2>
                  <p className="note">{cross.note}</p>
                  {cross.dims.map((item) => (
                    <p key={item.name}><b>{item.name}</b> {item.agree ? '可信度高' : '不确定'}。八字：{item.bazi}。紫微：{item.ziwei}。</p>
                  ))}
                </section>
              )}
              {agreeChart && agreePrivate ? <ReadingPanel reading={readBazi(chart)} /> : <p className="note">勾选上面两处之后，再展开文字解读。</p>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
