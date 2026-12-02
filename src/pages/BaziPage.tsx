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
    const id = window.setTimeout(() => setRitual(false), 1200);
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
    <div className="workbench">
      <aside className="panel no-print">
        <div className="stack">
          <h2 className="serif">填写信息</h2>
          <p>{draft.name || '未命名'} · {draft.gender === 'male' ? '男' : '女'} · {draft.year}-{draft.month}-{draft.day}</p>
          <p className="note">{draft.cityId ? '出生地已选，可在个人档案里改。' : '出生地未选。'}</p>
          <label className="field">本次关注方向
            <select value={focus} onChange={(event) => setFocus(event.target.value)}>
              {['事业', '感情', '健康', '学业', '财运'].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={agreeChart} onChange={(event) => setAgreeChart(event.target.checked)} />我知道这是文化推演，不是诊断或决策。</label>
          <label className="check"><input type="checkbox" checked={agreePrivate} onChange={(event) => setAgreePrivate(event.target.checked)} />出生时间只在这台浏览器里排盘。</label>
        </div>
        <BirthForm value={draft} onChange={patchDraft} />
      </aside>
      <div className="stack chart-shell" id="result">
        {draft.id === 'sample-1990' && problems.length === 0 && <p className="note">这是校验示例，不是你的命盘。改成自己的时间后，盘会跟着变。</p>}
        {problems.length > 0 && <div className="empty-state"><p>命例还没填完整，盘面先不画。{problems.join('；')}</p></div>}
        {result.error && <div className="error">{result.error}</div>}
        <div className="side-notes">
          <article className="panel"><h2 className="serif">解读会包含</h2><p>四柱信息与口轻确认。五行十神结构。大运流年。你选的「{focus}」落在盘上。</p></article>
          <article className="panel"><h2 className="serif">隐私保护</h2><p>出生时间只在这台浏览器里排盘，不会在页面公开。</p></article>
        </div>
        {chart && ritual && <p className="testing-seal">正在按节气排四柱…</p>}
        {chart && !ritual && (
          <>
            <div className="section-title">
              <h2 className="serif">{draft.name} · {chart.lunarText} · {focus}</h2>
              <ResultActions text={`${baziText(chart)}\n\n${readingText(readBazi(chart))}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-八字-${draft.name}.png`)} />
            </div>
            <div ref={ref}>
              <BaziBoard chart={chart} />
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
              <BaziFigures chart={chart} />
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

function BaziBoard({ chart }: { chart: BaziChart }) {
  const scores = Object.entries(chart.strength.scores) as Array<[string, number]>;
  const total = scores.reduce((sum, [, value]) => sum + value, 0) || 1;
  const gods = new Map<string, number>();
  for (const pillar of chart.pillars) {
    gods.set(pillar.shiShen, (gods.get(pillar.shiShen) ?? 0) + 1);
    for (const hidden of pillar.hide) gods.set(hidden.shiShen, (gods.get(hidden.shiShen) ?? 0) + 1);
  }
  const godMax = Math.max(1, ...gods.values());
  const rows = ['天干', '地支', '藏干', '十神', '纳音', '星运', '空亡'] as const;
  return (
    <div className="bazi-board stack">
      <section className="panel bazi-energy">
        <h2 className="serif">五行能量</h2>
        <svg viewBox="0 0 160 160" className="ring" role="img" aria-label="五行占比">
          {scores.map(([name, value], index) => {
            const start = scores.slice(0, index).reduce((sum, [, item]) => sum + item, 0) / total;
            const end = start + value / total;
            const a0 = start * Math.PI * 2 - Math.PI / 2;
            const a1 = end * Math.PI * 2 - Math.PI / 2;
            const x0 = 80 + Math.cos(a0) * 58;
            const y0 = 80 + Math.sin(a0) * 58;
            const x1 = 80 + Math.cos(a1) * 58;
            const y1 = 80 + Math.sin(a1) * 58;
            const fill: Record<string, string> = { 木: '#7f9a90', 火: '#c0392b', 土: '#d4b06a', 金: '#f0dca0', 水: '#6d8ea8' };
            return <path key={name} d={`M80 80 L${x0} ${y0} A58 58 0 ${end - start > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={fill[name] ?? '#d4b06a'} />;
          })}
          <circle cx="80" cy="80" r="28" className="ring-hole" />
          <text x="80" y="84" textAnchor="middle">{chart.strength.dayMaster}</text>
        </svg>
        <p>{chart.strength.label} · 喜用 {chart.strength.favored.join('、')}</p>
      </section>
      <section className="panel">
        <h2 className="serif">专业四柱排盘</h2>
        <table className="table bazi-table">
          <thead><tr><th></th>{chart.pillars.map((pillar) => <th key={pillar.key}>{pillar.label}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th>{row}</th>
                {chart.pillars.map((pillar) => (
                  <td key={pillar.key} className="serif">
                    {row === '天干' && pillar.gan}
                    {row === '地支' && pillar.zhi}
                    {row === '藏干' && pillar.hide.map((item) => item.gan).join('')}
                    {row === '十神' && pillar.shiShen}
                    {row === '纳音' && pillar.naYin}
                    {row === '星运' && pillar.diShi}
                    {row === '空亡' && pillar.xunKong}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th>神煞</th>
              <td colSpan={4}>{chart.shenSha.map((item) => `${item.name}·${item.where}`).join(' ') || '这张盘没有列出常见神煞'}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2 className="serif">大运流年</h2>
        <div className="dayun">
          {chart.daYun.filter((row) => row.ganZhi).slice(0, 8).map((row) => (
            <div key={row.index}><b className="serif">{row.ganZhi}</b><span>{row.startAge}–{row.endAge}岁</span></div>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2 className="serif">十神占比</h2>
        {[...gods.entries()].map(([name, count]) => (
          <div className="bar-row" key={name}><span>{name}</span><div className="track"><i style={{ width: `${(count / godMax) * 100}%` }} /></div><em>{count}</em></div>
        ))}
        <p className="note">根数来自四柱天干和藏干，没有人口占比，所以不写稀有百分比。</p>
      </section>
    </div>
  );
}
