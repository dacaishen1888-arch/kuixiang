import { useEffect, useMemo, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { ChineseDateField } from '../components/ChineseDate.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { ACTIVITIES, chooseDays, dayPage, iso, monthGrid } from '../lib/almanac.ts';
import { chartBazi } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import './almanac.css';
import { readCheckinDays, todayKey } from '../lib/checkin.ts';

function MiniCompass({ label }: { label: string }) {
  const bearings: Record<string, number> = { 正北: 0, 东北: 45, 正东: 90, 东南: 135, 正南: 180, 西南: 225, 正西: 270, 西北: 315 };
  const name = Object.keys(bearings).find((item) => label.includes(item)) ?? '正北';
  return (
    <svg className="mini-compass" viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="28" fill="none" stroke="#c4a15a" strokeWidth="1.6" />
      <circle cx="36" cy="36" r="3" fill="#e7c98a" />
      <path d="M36 12l4 22-4-4-4 4z" fill="#e7c98a" transform={`rotate(${bearings[name]} 36 36)`} />
    </svg>
  );
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function parseDate(value: string): { year: number; month: number; day: number } | null {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

export function AlmanacPage() {
  const { draft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [selected, setSelected] = useState({ year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() });
  const [activity, setActivity] = useState('marry');
  const [avoid, setAvoid] = useState(true);
  const [start, setStart] = useState(iso(today.getFullYear(), today.getMonth() + 1, today.getDate()));
  const [end, setEnd] = useState(() => {
    const later = new Date(today);
    later.setDate(later.getDate() + 45);
    return iso(later.getFullYear(), later.getMonth() + 1, later.getDate());
  });
  const [clock, setClock] = useState(() => new Date());
  const [checkins, setCheckins] = useState(() => new Set(readCheckinDays()));
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    const sync = () => setCheckins(new Set(readCheckinDays()));
    window.addEventListener('kuixiang-checkin', sync);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('kuixiang-checkin', sync);
    };
  }, []);
  const grid = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const page = useMemo(() => dayPage(selected.year, selected.month, selected.day), [selected]);
  const branch = useMemo(() => {
    try {
      return chartBazi(profileToBirth(draft)).pillars[0]?.zhi ?? '';
    } catch {
      return '';
    }
  }, [draft]);
  const chosen = useMemo(() => {
    const from = parseDate(start);
    const to = parseDate(end);
    if (!from || !to) return { days: [], truncated: false };
    const all = chooseDays(activity, from, to, avoid ? branch : null);
    return { ...all, days: avoid ? all.days.filter((day) => !day.clash) : all.days };
  }, [activity, start, end, avoid, branch]);
  const marked = useMemo(() => new Set(chosen.days.map((day) => iso(day.year, day.month, day.day))), [chosen.days]);
  const todayStamp = todayKey(clock.getTime());
  const todayParts = parseDate(todayStamp);
  const todayPage = useMemo(() => (todayParts ? dayPage(todayParts.year, todayParts.month, todayParts.day) : page), [todayParts, page]);

  // 展示层合并：数据里子时分两段（00:00–00:59 与 23:00–23:59，干支/吉凶各按原值），合成一张 23:00–00:59。
  const hourCards = useMemo(() => {
    const zi = page.times.filter((item) => item.zhi === '子');
    const rest = page.times.filter((item) => item.zhi !== '子');
    if (zi.length < 2) return page.times.map((item) => ({ key: item.ganZhi, title: item.ganZhi, sub: '', range: item.range, luck: item.luck, bad: item.luck === '凶' }));
    const early = zi.find((item) => item.range.startsWith('00:')) ?? zi[0];
    const late = zi.find((item) => item.range.startsWith('23:')) ?? zi[zi.length - 1];
    const merged = {
      key: 'zi-merged',
      title: '子时',
      sub: `23时 ${late.ganZhi} · 0时 ${early.ganZhi}`,
      range: '23:00–00:59',
      luck: `23时${late.luck} · 0时${early.luck}`,
      bad: late.luck === '凶' && early.luck === '凶',
    };
    return [merged, ...rest.map((item) => ({ key: item.ganZhi, title: item.ganZhi, sub: '', range: item.range, luck: item.luck, bad: item.luck === '凶' }))];
  }, [page.times]);

  return (
    <div className="pg-almanac">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>黄历</b></div><div className="tt"><h1>黄历</h1><SealMark char="历" /></div><div className="sub">看今天宜做什么、忌做什么</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel">
          <div className="almanac-summary">
            <div className="dbig"><div className="almanac-date">{String(todayParts?.day ?? selected.day).padStart(2, '0')}</div><div className="muted almanac-week">星期{todayPage.week}</div></div>
            <div className="almanac-summary-text"><div className="hd almanac-lunar">{todayPage.lunarText.replace(/^.*年/, '')}</div><div className="almanac-gz">{todayPage.yearGz}年 {todayPage.monthGz}月 {todayPage.dayGz}日</div><div className="note almanac-time">{todayPage.jieqi || `上一节气 ${todayPage.prevJie}`} · 现在 {clock.toLocaleTimeString('zh-CN', { hour12: false })}</div></div>
            <div className="g2 almanac-facts">
              <span className="muted">公历</span><span className="hd">{todayStamp}</span><span className="muted">农历</span><span className="hd">{todayPage.lunarText}</span><span className="muted">干支</span><span className="hd">{todayPage.dayGz}</span><span className="muted">节气</span><span className="hd">{todayPage.jieqi || todayPage.nextJie}</span>
            </div>
          </div>
        </section>
        <div className="row almanac-layout">
          <section className="panel c1 almanac-calendar">
            <div className="ptitle"><h2>{cursor.year}年{cursor.month}月</h2><div className="rt"><div className="tools">
              <button className="btn g sm" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -12))}>上年</button>
              <button className="btn g sm" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}>上月</button>
              <button className="btn g sm" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}>下月</button>
              <button className="btn g sm" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 12))}>下年</button>
            </div></div></div>
            <div ref={ref} className="almanac-calendar-body">
              <div className="calh">{['日', '一', '二', '三', '四', '五', '六'].map((dow) => <span key={dow}>{dow}</span>)}</div>
              <div className="calg">
                {grid.map((cell) => {
                  const key = iso(cell.year, cell.month, cell.day);
                  const on = cell.year === selected.year && cell.month === selected.month && cell.day === selected.day;
                  return <button key={key} className={`cd ${cell.inMonth ? '' : 'out'} ${key === todayStamp ? 'today' : ''} ${on ? 'sel' : ''} ${checkins.has(key) ? 'signed' : ''}`} aria-pressed={on} onClick={() => setSelected({ year: cell.year, month: cell.month, day: cell.day })}>
                    <b>{cell.day}</b><span className="jq"><i className={`dot ${cell.luck}`} />{cell.lunarDay}</span>{marked.has(key) && <em>择</em>}
                  </button>;
                })}
              </div>
            </div>
            <div className="almanac-calendar-actions"><span className="note">揆象 · 黄历 · 宜忌按节气月柱</span><ResultActions text={`揆象黄历 ${page.lunarText}\n宜 ${page.yi.join(' ')}\n忌 ${page.ji.join(' ')}\n彭祖 ${page.pengZuGan} ${page.pengZuZhi}\n吉神 ${page.jiShen.join(' ')}\n凶煞 ${page.xiongSha.join(' ')}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-黄历-${iso(selected.year, selected.month, selected.day)}.png`)} /></div>
          </section>
          <div className="c2 almanac-details">
            <section className="panel almanac-paper"><p className="paper-eyebrow">YI · JI</p><div className="ptitle"><h2>宜</h2></div><div className="yj y">{page.yi.join('　')}</div><div className="ptitle" style={{ marginTop: 14 }}><h2>忌</h2></div><div className="yj j">{page.ji.join('　')}</div></section>
            <section className="panel dir-card"><div className="ptitle"><h2>方位</h2></div><div className="almanac-direction"><MiniCompass label={page.cai} /><div><div className="hd">{page.cai.split('（')[0]}</div><p>财神 {page.cai}<br />喜神 {page.xi}<br />福神 {page.fu}</p></div></div></section>
          </div>
        </div>
        <div className="almanac-lower">
          <section className="panel almanac-hours-panel"><div className="ptitle"><h2>十二时辰</h2></div><div className="almanac-hours">
            {hourCards.map((item) => <article key={item.key} className={`card-s hr${item.bad ? ' ji' : ''}`}><div className="hd">{item.title}</div>{item.sub && <div className="note hr-sub">{item.sub}</div>}<div className="note">{item.range}</div><div className="note">{item.luck}</div></article>)}
          </div><p className="note almanac-hours-note">子时在数据中分两段（00:00–00:59 与 23:00–23:59），此处合并为一张，干支与吉凶按两段原值标注。</p></section>
          <section className="panel almanac-zheri-panel">
            <div className="ptitle"><h2>择日</h2><div className="rt">{chosen.truncated ? '范围已截到 366 天。' : `找到 ${chosen.days.length} 日`}</div></div>
            <div className="zheri-form">
              <label className="f">事项<select className="in" value={activity} onChange={(event) => setActivity(event.target.value)}>{ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}（{item.term}）</option>)}</select></label>
              <div className="frow"><ChineseDateField label="起始日期" value={start} onChange={setStart} /><ChineseDateField label="截止日期" value={end} onChange={setEnd} /></div>
              <label className="ck"><input type="checkbox" checked={avoid} onChange={(event) => setAvoid(event.target.checked)} /><i className={avoid ? 'on' : ''} />避开冲命主年支{branch ? `（${branch}）` : ''}</label>
            </div>
            <div className="table-scroll"><table className="t zheri-table"><thead><tr><th>公历</th><th>农历</th><th>干支</th><th>冲煞</th></tr></thead><tbody>
              {chosen.days.slice(0, 40).map((day) => <tr key={iso(day.year, day.month, day.day)}><td className="zheri-date">{iso(day.year, day.month, day.day)}<span>周{day.week}</span></td><td className="zheri-lunar">{day.lunarText.replace(/^.*年/, '')}</td><td className="serif">{day.dayGz}</td><td>{day.chong} 煞{day.sha}{day.clash ? ' · 冲年支' : ''}</td></tr>)}
            </tbody></table></div>
            {chosen.days.length === 0 && <p className="note">这段日子里没有同时写入宜、且不在忌中的日期。可以放宽范围，或取消冲年支。</p>}
          </section>
        </div>
      </main>
      <footer className="foot"><span>揆象 · 知时而作，顺势而行</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
