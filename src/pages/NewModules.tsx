import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { natalChart, readNatal, cityLatitude, type HouseSystem } from '../lib/astrochart.ts';
import { candlesOf } from '../lib/kline.ts';
import { castLiuren, readLiuren } from '../lib/liuren.ts';
import { LENO, drawLeno, lenoArt, readLeno } from '../lib/lenormand.ts';
import { castByNumbers, castByText, castByTime, readMei } from '../lib/meihua.ts';
import { readingText } from '../lib/reading.ts';
import { chartBazi } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { CityField } from '../components/CityField.tsx';
import { placeLongitude } from '../lib/cities.ts';
import { castXiao, castXiaoByNumbers, readXiao } from '../lib/xiaoliuren.ts';
import { pickDays } from '../lib/zheri.ts';
import { ACTIVITIES } from '../lib/almanac.ts';
import { useProfiles } from '../state.tsx';
import { exportNode } from '../lib/export-png.ts';
import { isoTime, parseIsoTime, scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

function Pane({ text, file, children }: { text: string; file: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="stack" id="result">
      <ResultActions text={`${text}\n\n仅供文化参考`} onExport={() => ref.current && void exportNode(ref.current, file)} />
      {children}
    </div>
  );
}

export function MeihuaPage() {
  const [mode, setMode] = useState<'time' | 'num' | 'text'>('time');
  const [a, setA] = useState(8);
  const [b, setB] = useState(6);
  const [text, setText] = useState('春');
  const chart = useMemo(() => {
    if (mode === 'num') return castByNumbers(a, b);
    if (mode === 'text') return castByText(text);
    const now = new Date();
    return castByTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours());
  }, [mode, a, b, text]);
  const reading = chart ? readMei(chart) : null;
  return (
    <div className="workbench">
      <aside className="panel stack">
        <button className={`btn ${mode === 'time' ? '' : 'line'}`} onClick={() => setMode('time')}>时间起卦</button>
        <button className={`btn ${mode === 'num' ? '' : 'line'}`} onClick={() => setMode('num')}>数字起卦</button>
        <button className={`btn ${mode === 'text' ? '' : 'line'}`} onClick={() => setMode('text')}>汉字笔画</button>
        {mode === 'num' && (
          <div className="row">
            <label className="field">上数<input type="number" value={a} onChange={(e) => setA(Number(e.target.value))} /></label>
            <label className="field">下数<input type="number" value={b} onChange={(e) => setB(Number(e.target.value))} /></label>
          </div>
        )}
        {mode === 'text' && <label className="field">字<input value={text} onChange={(e) => setText(e.target.value)} /></label>}
      </aside>
      {chart && reading && (
        <Pane text={readingText(reading)} file="揭象-梅花.png">
          <article className="panel">
            <h2 className="serif">{chart.original.name}</h2>
            <p>体{chart.body} · 用{chart.use} · {chart.relation}</p>
            <p>互{chart.mutual.name} · 变{chart.changed.name} · 动爻{chart.moving}</p>
          </article>
          <ReadingPanel reading={reading} />
        </Pane>
      )}
    </div>
  );
}

export function LiurenPage() {
  const now = new Date();
  const [hour, setHour] = useState(now.getHours());
  const { draft } = useProfiles();
  const chart = useMemo(() => {
    const bazi = chartBazi(profileToBirth({ ...draft, hour }));
    return castLiuren(bazi.pillars[2]?.gan ?? '甲', bazi.pillars[2]?.zhi ?? '子', bazi.pillars[1]?.zhi ?? '寅', bazi.pillars[3]?.zhi ?? '子');
  }, [draft, hour]);
  const reading = readLiuren(chart);
  return (
    <div className="workbench">
      <aside className="panel">
        <div className="solar-when">
          <label className="field mobile-when">时辰
            <input type="time" value={isoTime(hour, 0)} onChange={(e) => { const next = parseIsoTime(e.target.value); if (next) setHour(next.hour); }} onBlur={() => scrollToResult()} />
          </label>
          <div className="desktop-when">
            <label className="field">时辰（点）<input type="number" min={0} max={23} value={hour} onChange={(e) => setHour(Number(e.target.value))} /></label>
          </div>
        </div>
        <p className="note">日课用当前命例的日柱，月将用月支。可先在八字页保存生辰。</p>
      </aside>
      <Pane text={readingText(reading)} file="揭象-大六壬.png">
        <article className="panel">
          <h2 className="serif">{chart.transmit.name}</h2>
          <p>三传 {chart.transmit.branches.join(' · ')}</p>
          <p className="note">{chart.lessons.map((item) => `${item.lower}上${item.upper}${item.ke}`).join(' / ')}</p>
          <p className="note">天将 {Object.entries(chart.generals).map(([branch, name]) => `${branch}${name}`).join(' ')}</p>
        </article>
        <ReadingPanel reading={reading} />
      </Pane>
    </div>
  );
}

export function XiaoPage() {
  const now = new Date();
  const [mode, setMode] = useState<'clock' | 'num'>('clock');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [day, setDay] = useState(now.getDate());
  const [hour, setHour] = useState(now.getHours());
  const cast = useMemo(
    () => (mode === 'num' ? castXiaoByNumbers(month, day, hour) : castXiao(month, day, hour)),
    [mode, month, day, hour],
  );
  const reading = readXiao(cast);
  return (
    <div className="workbench">
      <aside className="panel stack">
        <div className="row">
          <button className={`btn ${mode === 'clock' ? '' : 'line'}`} type="button" onClick={() => setMode('clock')}>月日时</button>
          <button className={`btn ${mode === 'num' ? '' : 'line'}`} type="button" onClick={() => setMode('num')}>数字</button>
        </div>
        <SolarWhen
          year={now.getFullYear()}
          month={month}
          day={day}
          hour={hour}
          minute={0}
          onChange={(patch) => {
            if (patch.month != null) setMonth(patch.month);
            if (patch.day != null) setDay(patch.day);
            if (patch.hour != null) setHour(patch.hour);
          }}
        >
          <label className="field">月<input type="number" value={month} onChange={(e) => setMonth(Number(e.target.value))} /></label>
          <label className="field">日<input type="number" value={day} onChange={(e) => setDay(Number(e.target.value))} /></label>
          <label className="field">时<input type="number" value={hour} onChange={(e) => setHour(Number(e.target.value))} /></label>
        </SolarWhen>
      </aside>
      <Pane text={readingText(reading)} file="揭象-小六壬.png">
        <article className="panel"><h2 className="serif">{cast.hour}</h2><p>月{cast.month} · 日{cast.day} · 时{cast.hour}</p></article>
        <ReadingPanel reading={reading} />
      </Pane>
    </div>
  );
}

export function LenoPage() {
  const [spread, setSpread] = useState<'三张' | '九宫' | '全牌'>('三张');
  const [cards, setCards] = useState(() => drawLeno(1, 3));
  const reading = readLeno(cards, spread);
  return (
    <div className="stack">
      <div className="row">
        <button className={`btn ${spread === '三张' ? '' : 'line'}`} onClick={() => { setSpread('三张'); setCards(drawLeno(Date.now(), 3)); }}>三张</button>
        <button className={`btn ${spread === '九宫' ? '' : 'line'}`} onClick={() => { setSpread('九宫'); setCards(drawLeno(Date.now(), 9)); }}>九宫</button>
        <button className={`btn ${spread === '全牌' ? '' : 'line'}`} onClick={() => { setSpread('全牌'); setCards(drawLeno(Date.now(), 36)); }}>全牌</button>
      </div>
      <Pane text={readingText(reading)} file="揭象-雷诺曼.png">
        <div className={spread === '九宫' ? 'house-grid' : 'hero-cards'}>
          {cards.map((card, index) => (
            <article key={`${card.name}${index}`}>
              <svg viewBox="0 0 80 48" className="card-art" aria-hidden="true"><rect x="2" y="2" width="76" height="44" fill="none" stroke="#c9a464" /><path d={lenoArt(LENO.findIndex((item) => item.name === card.name))} fill="none" stroke="#e3c98d" /></svg>
              <b className="serif">{card.name}</b>
              <p>{card.text}</p>
            </article>
          ))}
        </div>
        <ReadingPanel reading={reading} />
      </Pane>
    </div>
  );
}

export function AstroPage() {
  const { draft, patchDraft } = useProfiles();
  const [system, setSystem] = useState<HouseSystem>('whole');
  const [lat, setLat] = useState(() => cityLatitude(draft.cityId));
  const [lon, setLon] = useState(draft.longitude ?? 116.4);
  const chart = useMemo(() => {
    const date = new Date(Date.UTC(draft.year, draft.month - 1, draft.day, draft.hour - 8, draft.minute));
    return natalChart(date, lon, lat, system);
  }, [draft, lat, lon, system]);
  const reading = readNatal(chart);
  return (
    <div className="workbench">
      <aside className="panel stack">
        <label className="field">城市
          <CityField cityId={draft.cityId} onPick={(place) => {
            patchDraft(place ? { cityId: place.id, longitude: place.longitude } : { cityId: null });
            if (place) { setLat(place.latitude); setLon(place.longitude); }
            else { const lon = placeLongitude(draft.cityId); if (lon != null) setLon(lon); }
          }} />
        </label>
        <label className="field">纬度<input type="number" value={lat} onChange={(e) => setLat(Number(e.target.value))} /></label>
        <label className="field">经度<input type="number" value={lon} onChange={(e) => setLon(Number(e.target.value))} /></label>
        <label className="field">宫位
          <select value={system} onChange={(e) => setSystem(e.target.value as HouseSystem)}>
            <option value="whole">整宫</option>
            <option value="placidus">Placidus</option>
          </select>
        </label>
      </aside>
      <Pane text={readingText(reading)} file="揭象-星盘.png">
        <ChartWheel chart={chart} />
        <ReadingPanel reading={reading} />
      </Pane>
    </div>
  );
}

function ChartWheel({ chart }: { chart: ReturnType<typeof natalChart> }) {
  const pt = (lon: number, r: number) => {
    const a = ((180 - lon) * Math.PI) / 180;
    return [160 + Math.cos(a) * r, 160 + Math.sin(a) * r];
  };
  return (
    <svg viewBox="0 0 320 320" className="astro-wheel" role="img" aria-label="本命盘">
      <circle cx="160" cy="160" r="150" fill="none" stroke="#c9a464" />
      <circle cx="160" cy="160" r="108" fill="none" stroke="#c9a464" />
      {chart.houses.map((cusp, index) => {
        const [x, y] = pt(cusp, 150);
        return <line key={index} x1="160" y1="160" x2={x} y2={y} stroke="rgba(201,164,100,.45)" />;
      })}
      {chart.houses.map((cusp, index) => {
        const [x, y] = pt(cusp + 8, 124);
        return <text key={`h${index}`} x={x} y={y} textAnchor="middle" fill="#c9a464" fontSize="10">{index + 1}</text>;
      })}
      {chart.aspects.slice(0, 10).map((aspect) => {
        const left = chart.planets.find((item) => item.name === aspect.a);
        const right = chart.planets.find((item) => item.name === aspect.b);
        if (!left || !right) return null;
        const [x1, y1] = pt(left.lon, 78);
        const [x2, y2] = pt(right.lon, 78);
        return <line key={`${aspect.a}${aspect.b}${aspect.name}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={aspect.name === '冲' || aspect.name === '刑' ? '#c45c48' : '#8ea8a4'} strokeWidth="0.6" />;
      })}
      {chart.planets.map((planet) => {
        const [x, y] = pt(planet.lon, 96);
        return <text key={planet.name} x={x} y={y} textAnchor="middle" fill="#f4efe4" fontSize="11">{planet.name.slice(0, 1)}</text>;
      })}
      <text x="160" y="156" textAnchor="middle" fill="#e3c98d" fontSize="11">升 {Math.round(chart.asc)}°</text>
      <text x="160" y="172" textAnchor="middle" fill="#e3c98d" fontSize="11">顶 {Math.round(chart.mc)}°</text>
    </svg>
  );
}

export function ZheriPage() {
  const { draft } = useProfiles();
  const today = new Date();
  const [activity, setActivity] = useState('marry');
  const [days, setDays] = useState(30);
  const [avoid, setAvoid] = useState(true);
  const branch = useMemo(() => {
    try { return chartBazi(profileToBirth(draft)).pillars[0]?.zhi ?? ''; } catch { return ''; }
  }, [draft]);
  const list = useMemo(() => {
    const start = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + days);
    return pickDays(activity, start, { year: endDate.getFullYear(), month: endDate.getMonth() + 1, day: endDate.getDate() }, avoid ? branch : null).slice(0, 12);
  }, [activity, days, avoid, branch, today]);
  const text = list.map((day) => `${day.year}-${day.month}-${day.day} ${day.score} ${day.reasons.join(' ')}`).join('\n');
  return (
    <div className="workbench">
      <aside className="panel stack">
        <label className="field">事项
          <select value={activity} onChange={(e) => setActivity(e.target.value)}>
            {ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="field">范围（天）<input type="number" min={7} max={120} value={days} onChange={(e) => setDays(Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={avoid} onChange={(e) => setAvoid(e.target.checked)} />避开冲年支{branch}</label>
      </aside>
      <Pane text={text} file="揭象-择日.png">
        <table className="table">
          <thead><tr><th>日期</th><th>分</th><th>理由</th></tr></thead>
          <tbody>
            {list.map((day) => (
              <tr key={`${day.year}${day.month}${day.day}`}><td>{day.year}-{day.month}-{day.day}</td><td>{day.score}</td><td>{day.reasons.join('，')}</td></tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="note">这段日子里没有同时宜该事、又不冲所避的日子。可以放宽范围。</p>}
        <ReadingPanel reading={{ blocks: [{ id: 'remedy', title: '化解与趋避', body: ['为什么：分数来自宜忌、黄黑道、建除和是否冲生辰，所以分高只是条文较顺。怎么做：优先用分高的日子，必须用低分日时把事情缩到半天，并避开日支所冲的时辰。'] }] }} />
      </Pane>
    </div>
  );
}

export function KlinePage() {
  const { draft } = useProfiles();
  const rows = useMemo(() => {
    try { return candlesOf(chartBazi(profileToBirth(draft))); } catch { return []; }
  }, [draft]);
  const [hover, setHover] = useState(0);
  const current = rows[hover];
  const text = rows.map((row) => `${row.year} ${row.ganZhi} 收${row.close} ${row.reason}`).join('\n');
  return (
    <Pane text={text} file="揭象-人生K线.png">
      <p className="note">点或悬停某一根，看当年理由与化解。导出图片含盘面和当前这一年。</p>
      <div className="chart-scroll">
      <svg viewBox={`0 0 ${Math.max(rows.length * 14, 320)} 220`} className="kline" role="img" aria-label="人生K线">
        {rows.map((row, index) => {
          const x = 20 + index * 14;
          const y = (n: number) => 200 - n * 1.8;
          const up = row.close >= row.open;
          return (
            <g key={row.year} onMouseEnter={() => setHover(index)} onClick={() => setHover(index)}>
              <line x1={x} x2={x} y1={y(row.high)} y2={y(row.low)} stroke="#c9a464" />
              <rect x={x - 4} y={y(Math.max(row.open, row.close))} width="8" height={Math.max(2, Math.abs(y(row.open) - y(row.close)))} fill={up ? '#c23a72' : '#7eb0d4'} />
            </g>
          );
        })}
      </svg>
      </div>
      {current && (
        <article className="panel">
          <h2 className="serif">{current.year} · {current.ganZhi}</h2>
          <p>{current.reason}</p>
          <p>{current.remedy}</p>
        </article>
      )}
      <ReadingPanel reading={{ blocks: [{ id: 'remedy', title: '化解与趋避', body: [current?.remedy ?? '先保存命例，再看每年的开收。', '开是天干主题，收是干支合看。高是最好的流月，低是最差的流月。'] }] }} />
    </Pane>
  );
}
