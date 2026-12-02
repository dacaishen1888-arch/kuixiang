import { useEffect, useMemo, useRef, useState } from 'react';
import { ChineseDateField } from '../components/ChineseDate.tsx';
import { BrandCaption } from '../components/Logo.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { ACTIVITIES, chooseDays, dayPage, iso, monthGrid } from '../lib/almanac.ts';
import { chartBazi } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { readCheckinDays, todayKey } from '../lib/checkin.ts';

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

  return (
    <div className="stack almanac-page">
      <section className="almanac-banner">
        <div className="date-block">
          <b>{String(todayParts?.day ?? selected.day).padStart(2, '0')}</b>
          <span>星期{todayPage.week}</span>
        </div>
        <div>
          <h2 className="serif">{todayPage.lunarText.replace(/^.*年/, '')}</h2>
          <p>{todayPage.yearGz}年 {todayPage.monthGz}月 {todayPage.dayGz}日</p>
          <p className="note">{todayPage.jieqi || `上一节气 ${todayPage.prevJie}`} · {clock.toLocaleTimeString('zh-CN', { hour12: false })}</p>
        </div>
      </section>
      <div className="facts">
        <span className="fact">公历 <b>{todayStamp}</b></span>
        <span className="fact">农历 <b>{todayPage.lunarText}</b></span>
        <span className="fact">干支 <b>{todayPage.dayGz}</b></span>
        <span className="fact">节气 <b>{todayPage.jieqi || todayPage.nextJie}</b></span>
      </div>
      <div className="section-title">
        <h2 className="serif">{cursor.year}年{cursor.month}月</h2>
        <div className="actions">
          <button className="btn-ghost" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -12))}>上年</button>
          <button className="btn-ghost" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}>上月</button>
          <button className="btn-ghost" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}>下月</button>
          <button className="btn-ghost" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 12))}>下年</button>
          <ResultActions
            text={`揆象黄历 ${page.lunarText}\n宜 ${page.yi.join(' ')}\n忌 ${page.ji.join(' ')}\n彭祖 ${page.pengZuGan} ${page.pengZuZhi}\n吉神 ${page.jiShen.join(' ')}\n凶煞 ${page.xiongSha.join(' ')}`}
            onExport={() => ref.current && void exportNode(ref.current, `揆象-黄历-${iso(selected.year, selected.month, selected.day)}.png`)}
          />
        </div>
      </div>
      <div ref={ref}>
      <div className="cal-layout">
        <div>
          <BrandCaption kicker="黄历" detail="宜忌按节气月柱" />
          <div className="month">
            {['日', '一', '二', '三', '四', '五', '六'].map((dow) => <div key={dow} className="dow">{dow}</div>)}
            {grid.map((cell) => {
              const key = iso(cell.year, cell.month, cell.day);
              const on = cell.year === selected.year && cell.month === selected.month && cell.day === selected.day;
              return (
                <button
                  key={key}
                  className={`daybtn ${cell.inMonth ? '' : 'off'} ${on ? 'on' : ''} ${key === todayStamp ? 'is-today' : ''} ${checkins.has(key) ? 'signed' : ''}`}
                  onClick={() => setSelected({ year: cell.year, month: cell.month, day: cell.day })}
                >
                  <span className="n">{cell.day}</span>
                  <span className="l"><i className={`dot ${cell.luck}`} />{cell.lunarDay}</span>
                  {marked.has(key) && <span className="l">合择日</span>}
                </button>
              );
            })}
          </div>
        </div>
        <aside className="panel">
          <h2 className="serif">{page.lunarText}</h2>
          <p>{page.yearGz}年 {page.monthGz}月 {page.dayGz}日 · 星期{page.week} · {page.zodiac}</p>
          <p>建除 {page.zhiXing} · {page.tianShenLuck} · 冲 {page.chong} · 煞 {page.sha}</p>
          <p>彭祖 {page.pengZuGan}；{page.pengZuZhi}</p>
          <p className="note">吉神 {page.jiShen.join('、') || '无'}</p>
          <p className="note">凶煞 {page.xiongSha.join('、') || '无'}</p>
          <p>财神 {page.cai}<br />喜神 {page.xi}<br />福神 {page.fu}</p>
          <p className="note">上一节气 {page.prevJie}<br />下一节气 {page.nextJie}{page.jieqi ? ` · 本日${page.jieqi}` : ''}</p>
          <div className="cols">
            <div><b>今日所宜</b><div className="chips">{page.yi.map((item) => <span key={item} className="chip">{item}</span>)}</div></div>
            <div><b>今日所忌</b><div className="chips">{page.ji.map((item) => <span key={item} className="chip bad">{item}</span>)}</div></div>
          </div>
          <p className="compass-card">财神方位 <b>{page.cai}</b></p>
        </aside>
      </div>
      <section className="panel">
        <h2 className="serif">十二时辰</h2>
        <div className="times">
          {page.times.map((item) => (
            <article key={`${item.ganZhi}${item.range}`} className="time-card">
              <b className="serif">{item.ganZhi}</b>
              <div>{item.range}</div>
              <div className={item.luck === '吉' ? 'luck-吉' : 'luck-凶'}>{item.luck}</div>
            </article>
          ))}
        </div>
      </section>
      </div>
      <section className="panel">
        <div className="section-title">
          <h2 className="serif">择日</h2>
          <span className="note">{chosen.truncated ? '范围已截到 366 天。' : `找到 ${chosen.days.length} 日`}</span>
        </div>
        <div className="zheri-form">
          <label className="field matter">事项
            <select value={activity} onChange={(e) => setActivity(e.target.value)}>
              {ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}（{item.term}）</option>)}
            </select>
          </label>
          <div className="date-pair">
            <ChineseDateField label="起始日期" value={start} onChange={setStart} />
            <ChineseDateField label="截止日期" value={end} onChange={setEnd} />
          </div>
          <label className="check">
            <input type="checkbox" checked={avoid} onChange={(e) => setAvoid(e.target.checked)} />
            避开冲命主年支{branch ? `（${branch}）` : ''}
          </label>
        </div>
        <table className="table">
          <thead><tr><th>公历</th><th>农历</th><th>干支</th><th>冲煞</th></tr></thead>
          <tbody>
            {chosen.days.slice(0, 40).map((day) => (
              <tr key={iso(day.year, day.month, day.day)}>
                <td>{iso(day.year, day.month, day.day)} 周{day.week}</td>
                <td>{day.lunarText}</td>
                <td className="serif">{day.dayGz}</td>
                <td>{day.chong} 煞{day.sha}{day.clash ? ' · 冲年支' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {chosen.days.length === 0 && <p className="note">这段日子里没有同时写入宜、且不在忌中的日期。可以放宽范围，或取消冲年支。</p>}
      </section>
    </div>
  );
}
