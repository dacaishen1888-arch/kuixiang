import { useEffect, useMemo, useRef, useState } from 'react';
import { ChineseDateField } from '../components/ChineseDate.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import {
  ACTIVITIES,
  bearingOf,
  chooseDays,
  dayPage,
  iso,
  monthGrid,
  parseJie,
  termLine,
  type Bearing,
  type DayPage,
  type MonthCell,
  type TimeLuck,
} from '../lib/almanac.ts';
import { chartBazi } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';

type Ymd = { year: number; month: number; day: number };

const ROSE: Array<Bearing | null> = ['西北', '正北', '东北', '正西', null, '正东', '西南', '正南', '东南'];

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function parseDate(value: string): Ymd | null {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

function sameDay(a: Ymd, b: Ymd) {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function clockText(now: Date) {
  return [now.getHours(), now.getMinutes(), now.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
}

function slotIndex(times: TimeLuck[], now: Date) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return times.findIndex((item) => {
    const match = /(\d{1,2}):(\d{2})[–-](\d{1,2}):(\d{2})/.exec(item.range);
    if (!match) return false;
    const start = Number(match[1]) * 60 + Number(match[2]);
    const end = Number(match[3]) * 60 + Number(match[4]);
    if (end >= start) return minutes >= start && minutes <= end;
    return minutes >= start || minutes <= end;
  });
}

function almanacText(page: DayPage) {
  return [
    `揆象黄历 ${page.lunarText}`,
    `公历 ${page.year}年${page.month}月${page.day}日 星期${page.week}`,
    `干支 ${page.yearGz}年 ${page.monthGz}月 ${page.dayGz}日`,
    termLine(page),
    page.festivals.length ? `节日 ${page.festivals.join(' ')}` : '',
    `宜 ${page.yi.join(' ') || '无'}`,
    `忌 ${page.ji.join(' ') || '无'}`,
    `财神 ${page.cai}`,
    `喜神 ${page.xi}`,
    `福神 ${page.fu}`,
    `冲 ${page.chong} 煞${page.sha}`,
    `彭祖 ${page.pengZuGan} ${page.pengZuZhi}`,
    `吉神 ${page.jiShen.join(' ') || '无'}`,
    `凶煞 ${page.xiongSha.join(' ') || '无'}`,
  ].filter(Boolean).join('\n');
}

function TermFact({ page }: { page: DayPage }) {
  const prev = parseJie(page.prevJie);
  const next = parseJie(page.nextJie);
  if (page.jieqi) {
    return (
      <dd>
        {page.jieqi}
        <small>
          本日交节
          {next ? <><br />下一节 {next.name}<br />{next.month}月{next.day}日{next.time ? ` ${next.time}` : ''}</> : null}
        </small>
      </dd>
    );
  }
  return (
    <dd>
      {next?.name ?? '节气'}
      <small>
        {next ? <>{next.month}月{next.day}日{next.time ? ` ${next.time}` : ''}<br />尚未到</> : null}
        {prev ? <><br />上一节 {prev.name}</> : null}
      </small>
    </dd>
  );
}

function DirectionBoard({ page }: { page: DayPage }) {
  const gods = [
    { mark: '财', name: '财神', text: page.cai },
    { mark: '喜', name: '喜神', text: page.xi },
    { mark: '福', name: '福神', text: page.fu },
  ].map((item) => ({ ...item, bearing: bearingOf(item.text) }));
  return (
    <section className="panel almanac-bearing" aria-label="方位">
      <h3 className="serif">方位</h3>
      <div className="almanac-bearing-body">
        <ul className="almanac-bearing-list">
          {gods.map((item) => (
            <li key={item.name}>
              <span>{item.name}</span>
              <b>{item.text}</b>
            </li>
          ))}
          <li>
            <span>冲煞</span>
            <b>冲 {page.chong} · 煞{page.sha}</b>
          </li>
        </ul>
        <div className="bearing-grid" role="img" aria-label={gods.map((item) => `${item.name}${item.text}`).join('，')}>
          {ROSE.map((dir, index) => {
            const here = dir ? gods.filter((item) => item.bearing === dir) : [];
            return (
              <div key={`${dir ?? 'day'}${index}`} className={`bearing-cell${here.length ? ' on' : ''}${dir ? '' : ' center'}`}>
                {dir ? (
                  <>
                    {here.length > 0 && <em>{here.map((item) => item.mark).join('')}</em>}
                    <span>{dir}</span>
                  </>
                ) : <b className="serif">{page.dayGz}</b>}
              </div>
            );
          })}
        </div>
      </div>
      <p className="note">中格是日柱。财、喜、福写在历法给出的方位上，同一方位并记。</p>
    </section>
  );
}

export function AlmanacPage() {
  const { draft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const today = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  const [cursor, setCursor] = useState({ year: today.year, month: today.month });
  const [selected, setSelected] = useState<Ymd>(today);
  const [activity, setActivity] = useState('marry');
  const [avoid, setAvoid] = useState(true);
  const [start, setStart] = useState(iso(today.year, today.month, today.day));
  const [end, setEnd] = useState(() => {
    const later = new Date(today.year, today.month - 1, today.day + 45);
    return iso(later.getFullYear(), later.getMonth() + 1, later.getDate());
  });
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
  const viewingToday = sameDay(selected, today);
  const selectedInView = selected.year === cursor.year && selected.month === cursor.month;
  const activeSlot = viewingToday ? slotIndex(page.times, now) : -1;

  function goToday() {
    const next = new Date();
    setNow(next);
    const day = { year: next.getFullYear(), month: next.getMonth() + 1, day: next.getDate() };
    setCursor({ year: day.year, month: day.month });
    setSelected(day);
  }

  function pickCell(cell: MonthCell) {
    setSelected({ year: cell.year, month: cell.month, day: cell.day });
    if (!cell.inMonth) setCursor({ year: cell.year, month: cell.month });
  }

  function showDay(day: Ymd) {
    setSelected(day);
    setCursor({ year: day.year, month: day.month });
    requestAnimationFrame(() => {
      document.getElementById('almanac-day')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  return (
    <div className="stack almanac">
      <div ref={ref} className="almanac-sheet">
        <div className="almanac-top">
          <section className="panel almanac-hero" id="almanac-day" aria-labelledby="almanac-lunar">
            <div className="almanac-hero-bar">
              <p className="almanac-kicker">{viewingToday ? '今日' : '所选'}</p>
              <p className="almanac-clock">
                <span>此刻</span>
                <time dateTime={now.toISOString()}>{clockText(now)}</time>
              </p>
              <div className="almanac-hero-actions no-print">
                <button type="button" className="btn ghost" onClick={goToday} disabled={viewingToday}>回到今日</button>
                <ResultActions
                  text={almanacText(page)}
                  onExport={() => ref.current && void exportNode(ref.current, `揆象-黄历-${iso(selected.year, selected.month, selected.day)}.png`)}
                />
              </div>
            </div>
            <div className="almanac-date">
              <h2 id="almanac-lunar" className="almanac-lunar serif">{page.lunarMonthName}{page.lunarDayName}</h2>
              <p className="almanac-solar" aria-live="polite">
                {page.year}年{page.month}月{page.day}日 · 星期{page.week} · {page.dayGz}日
              </p>
              <p className="almanac-term">{termLine(page)}</p>
              <p className="almanac-meta">
                建除{page.zhiXing} · {page.tianShenLuck} · 冲 {page.chong} · 煞{page.sha} · {page.zodiac}年
                {page.festivals.length > 0 ? ` · 节日 ${page.festivals.join('、')}` : ''}
              </p>
            </div>
          </section>

          <dl className="almanac-facts">
            <div>
              <dt>公历</dt>
              <dd>
                {page.month}月{page.day}日
                <small>{page.year}年 · 星期{page.week}</small>
              </dd>
            </div>
            <div>
              <dt>农历</dt>
              <dd>
                {page.lunarMonthName}{page.lunarDayName}
                <small>{page.lunarText.slice(0, page.lunarText.indexOf('年') + 1)} · {page.zodiac}年</small>
              </dd>
            </div>
            <div>
              <dt>干支纪日</dt>
              <dd>
                {page.dayGz}
                <small>{page.yearGz}年 · {page.monthGz}月</small>
              </dd>
            </div>
            <div>
              <dt>节气</dt>
              <TermFact page={page} />
            </div>
          </dl>
        </div>

        <section className="panel almanac-cal" aria-label="月历">
          <div className="almanac-cal-bar">
            <div className="almanac-cal-nav">
              <button type="button" className="btn ghost no-print" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}>上月</button>
              <h2 className="serif">{cursor.year}年{cursor.month}月</h2>
              <button type="button" className="btn ghost no-print" onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}>下月</button>
            </div>
            <button type="button" className="btn line no-print" onClick={goToday}>今天</button>
          </div>
          <p className="almanac-cal-note">
            点一天，日课、宜忌和方位换成那一天。
            {!selectedInView && (
              <>
                {' '}日课仍停在 {selected.year}年{selected.month}月{selected.day}日。
                <button type="button" className="almanac-inline" onClick={() => setCursor({ year: selected.year, month: selected.month })}>翻到这月</button>
              </>
            )}
          </p>
          <div className="almanac-grid">
            {['日', '一', '二', '三', '四', '五', '六'].map((dow) => <div key={dow} className="almanac-dow">{dow}</div>)}
            {grid.map((cell) => {
              const key = iso(cell.year, cell.month, cell.day);
              const on = sameDay(cell, selected);
              const isCellToday = sameDay(cell, today);
              const picked = marked.has(key);
              const label = [
                `${cell.year}年${cell.month}月${cell.day}日`,
                cell.mark,
                cell.inMonth ? '' : '邻月',
                isCellToday ? '今天' : '',
                picked ? '择日可用' : '',
              ].filter(Boolean).join('，');
              return (
                <button
                  key={key}
                  type="button"
                  className={`almanac-day${cell.inMonth ? '' : ' is-off'}${on ? ' is-on' : ''}${isCellToday ? ' is-today' : ''}${picked ? ' is-pick' : ''}`}
                  aria-pressed={on}
                  aria-current={isCellToday ? 'date' : undefined}
                  aria-label={label}
                  onClick={() => pickCell(cell)}
                >
                  {isCellToday && <em className="almanac-today-mark">今</em>}
                  <span className="almanac-num">{cell.day}</span>
                  <span className={`almanac-mark is-${cell.markKind}`}>{cell.mark}</span>
                </button>
              );
            })}
          </div>
          <p className="almanac-legend">
            <span><i className="swatch term" aria-hidden="true" />节气</span>
            <span><i className="swatch festival" aria-hidden="true" />节日</span>
            <span><i className="swatch today" aria-hidden="true" />今天</span>
            {marked.size > 0 && <span><i className="swatch pick" aria-hidden="true" />择日可用</span>}
          </p>
        </section>

        <div className="almanac-board">
          <p className="almanac-board-date serif">
            {page.lunarMonthName}{page.lunarDayName}
            <span>{page.year}年{page.month}月{page.day}日 · 星期{page.week} · {page.dayGz}日 · 建除{page.zhiXing}</span>
          </p>
          <div className="almanac-yj">
            <article className="panel">
              <h3 className="serif">宜<span>{page.yi.length}</span></h3>
              {page.yi.length > 0 ? (
                <ul className="almanac-terms">
                  {page.yi.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : <p className="note">这一天的宜是空的。</p>}
            </article>
            <article className="panel">
              <h3 className="serif">忌<span>{page.ji.length}</span></h3>
              {page.ji.length > 0 ? (
                <ul className="almanac-terms is-ji">
                  {page.ji.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : <p className="note">这一天的忌是空的。</p>}
            </article>
          </div>
          <DirectionBoard page={page} />
          <dl className="panel almanac-quiet">
            {page.festivals.length > 0 && (
              <div>
                <dt>节日</dt>
                <dd>{page.festivals.join('、')}</dd>
              </div>
            )}
            <div>
              <dt>彭祖</dt>
              <dd>{page.pengZuGan}；{page.pengZuZhi}</dd>
            </div>
            <div>
              <dt>吉神</dt>
              <dd>{page.jiShen.join('、') || '无'}</dd>
            </div>
            <div>
              <dt>凶煞</dt>
              <dd>{page.xiongSha.join('、') || '无'}</dd>
            </div>
          </dl>
        </div>

        <section className="panel">
          <div className="section-title">
            <h2 className="serif">时辰</h2>
            <span className="note">{viewingToday ? '此刻所在的时辰已标出。早晚子时分开。' : '早晚子时分开。吉凶按这一天的时辰。'}</span>
          </div>
          <div className="almanac-hours">
            {page.times.map((item, index) => (
              <article key={`${item.ganZhi}${item.range}`} className={`almanac-hour${index === activeSlot ? ' is-now' : ''}`}>
                <b className="serif">{item.ganZhi}</b>
                <div className="range">{item.range}</div>
                <div className={item.luck === '吉' ? 'luck-吉' : item.luck === '凶' ? 'luck-凶' : ''}>
                  {item.luck}{index === activeSlot ? ' · 此时' : ''}
                </div>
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
        <p className="lede">按事项在起止之内找宜、且不在忌里的日子。点公历，月历和日课翻到那一天。</p>
        <div className="form-grid almanac-find">
          <label className="field">事项
            <select value={activity} onChange={(event) => setActivity(event.target.value)}>
              {ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}（{item.term}）</option>)}
            </select>
          </label>
          <ChineseDateField label="起" value={start} onChange={setStart} />
          <ChineseDateField label="止" value={end} onChange={setEnd} />
          <label className="check">
            <input type="checkbox" checked={avoid} onChange={(event) => setAvoid(event.target.checked)} />
            避开冲命主年支{branch ? `（${branch}）` : ''}
          </label>
        </div>
        <div className="almanac-table">
        <table className="table">
          <thead><tr><th>公历</th><th>农历</th><th>干支</th><th>冲煞</th></tr></thead>
          <tbody>
            {chosen.days.slice(0, 40).map((day) => (
              <tr key={iso(day.year, day.month, day.day)}>
                <td>
                  <button type="button" className="almanac-jump" onClick={() => showDay(day)}>
                    {iso(day.year, day.month, day.day)} 周{day.week}
                  </button>
                </td>
                <td>{day.lunarText}</td>
                <td className="serif">{day.dayGz}</td>
                <td>{day.chong} 煞{day.sha}{day.clash ? ' · 冲年支' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {chosen.days.length > 40 && <p className="note">先列出 40 天。收窄起止可以看到后面的。</p>}
        {chosen.days.length === 0 && <p className="note">这段日子里没有同时写入宜、且不在忌中的日期。可以放宽范围，或取消冲年支。</p>}
      </section>

      <p className="almanac-source">
        宜忌、冲煞、节气、干支和财喜福方位，都按历法在这台设备上现算，不调用模型。月历标出节气，以及传统节日和公历节日。现代纪念日不列入。日期不会送出这台设备。
      </p>
    </div>
  );
}
