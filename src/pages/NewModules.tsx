import { useMemo, useRef, useState, type ReactNode } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { natalChart, readNatal, cityLatitude, type HouseSystem } from '../lib/astrochart.ts';
import { SIGNS, pairSigns, sunSign } from '../lib/zodiac.ts';
import { candlesOf } from '../lib/kline.ts';
import { castLiuren, readLiuren } from '../lib/liuren.ts';
import { castByNumbers, castByText, castByTime, readMei } from '../lib/meihua.ts';
import { readingText } from '../lib/reading.ts';
import { chartBazi } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { CityField } from '../components/CityField.tsx';
import { placeLongitude } from '../lib/cities.ts';
import { GODS, castXiao, castXiaoByNumbers, readXiao } from '../lib/xiaoliuren.ts';
import { pickDays } from '../lib/zheri.ts';
import { ACTIVITIES } from '../lib/almanac.ts';
import { useProfiles } from '../state.tsx';
import { exportNode } from '../lib/export-png.ts';
import { scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';
import './kline.css';
import './meihua.css';
import './liuren.css';
import './xiaoliuren.css';
import './astro.css';
import './zheri.css';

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
    <div className="pg-meihua">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>梅花</b></div><div className="tt"><h1>梅花</h1><SealMark char="梅" /></div><div className="sub">看体用谁占上风</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div className="seg"><button className={mode === 'time' ? 'on' : ''} onClick={() => setMode('time')}>时间起卦</button><button className={mode === 'num' ? 'on' : ''} onClick={() => setMode('num')}>数字起卦</button><button className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>文字起卦</button></div>{chart && reading && <ResultActions text={readingText(reading)} onExport={() => { const node = document.querySelector('.pg-meihua .g3'); if (node) void exportNode(node as HTMLElement, '揆象-梅花.png'); }} />}</div>
          {mode === 'num' && <div className="frow"><label className="f">上卦数字<input className="in" type="number" value={a} onChange={(e) => setA(Number(e.target.value))} /></label><label className="f">下卦数字<input className="in" type="number" value={b} onChange={(e) => setB(Number(e.target.value))} /></label></div>}
          {mode === 'text' && <label className="f">输入文字<input className="in" value={text} onChange={(e) => setText(e.target.value)} /></label>}
          {chart && <><div className="g3">
            <article className="card-s"><div className="muted">本卦</div><div className="hd">{chart.original.name}</div><div className="hxw"><HexFig upper={chart.upper} lower={chart.lower} moving={chart.moving} /></div><div className="note">上卦 {chart.upper} · 下卦 {chart.lower} · 动爻 {chart.moving}</div></article>
            <article className="card-s"><div className="muted">互卦</div><div className="hd">{chart.mutual.name}</div><div className="hxw"><HexFig upper={chart.mutual.upper} lower={chart.mutual.lower} /></div><div className="note">本卦中间四爻组成互卦</div></article>
            <article className="card-s"><div className="muted">变卦</div><div className="hd">{chart.changed.name}</div><div className="hxw"><HexFig upper={chart.changed.upper} lower={chart.changed.lower} /></div><div className="note">动爻 {chart.moving}</div></article>
          </div><div style={{ display: 'flex', gap: 10, marginTop: 18 }}><span className="tag f">体 {chart.body}</span><span className="tag">用 {chart.use}</span><span className="tag">生克关系 · {chart.relation}</span></div></>}
        </section>
        {chart && reading && <><div className="secdiv"><i /><b>解读</b><i /></div><ReadingPanel reading={reading} /><div className="ref">内容仅供文化参考</div></>}
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

export function LiurenPage() {
  const ref = useRef<HTMLDivElement>(null);
  const now = new Date();
  const [hour, setHour] = useState(now.getHours());
  const { draft } = useProfiles();
  const chart = useMemo(() => {
    const bazi = chartBazi(profileToBirth({ ...draft, hour }));
    return castLiuren(bazi.pillars[2]?.gan ?? '甲', bazi.pillars[2]?.zhi ?? '子', bazi.pillars[1]?.zhi ?? '寅', bazi.pillars[3]?.zhi ?? '子');
  }, [draft, hour]);
  const reading = readLiuren(chart);
  return (
    <div className="pg-liuren">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>大六壬</b></div><div className="tt"><h1>大六壬</h1><SealMark char="壬" /></div><div className="sub">看三传从哪开始、落到哪</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel"><div className="ptitle"><h2>起课时间</h2></div><div className="frow"><label className="f">时辰<input className="in" type="number" min={0} max={23} value={hour} onChange={(e) => { setHour(Number(e.target.value)); scrollToResult(); }} /></label><label className="f">月将<input className="in" readOnly value={chart.transmit.name} /></label><p className="note">按当前时间与命主出生信息排盘。时辰可调整。</p></div></section>
        <section className="panel" id="result"><div className="ptitle"><h2>四课 · 三传 · 十二天将</h2><div className="rt"><ResultActions text={readingText(reading)} onExport={() => { const node = document.querySelector('.pg-liuren .g6'); if (node) void exportNode(node as HTMLElement, '揆象-大六壬.png'); }} /></div></div>
          <div className="frow"><div className="g4">{chart.lessons.map((item,index) => <article className="card-s" key={`${item.lower}${item.upper}${index}`}><div className="muted">第 {index+1} 课</div><div className="hd serif">{item.upper} · {item.lower}</div><p className="note">{item.ke || '课'}</p></article>)}</div><div className="g"><span className="tag f">日干 {chart.dayStem}</span><span className="tag">日支 {chart.dayBranch}</span><span className="tag">月将 {chart.transmit.name}</span></div></div>
          <div className="ptitle"><h2>三传 · {chart.transmit.name}</h2></div><div className="g3">{chart.transmit.branches.map((branch,index) => <article className="card-s" key={branch+index}><div className="muted">{['初传','中传','末传'][index]}</div><div className="hd serif">{branch}</div><p className="note">{chart.transmit.note}</p></article>)}</div>
          <div className="lb">十二天将</div><div className="g6">{Object.entries(chart.generals).map(([branch,name]) => <article className="card-s" key={branch}><div className="muted">{branch}</div><div className="hd">{name}</div></article>)}</div>
          <div ref={ref}><div className="secdiv"><i /><b>解读</b><i /></div><ReadingPanel reading={reading} /><div className="ref">内容仅供文化参考</div></div>
        </section>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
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
    <div className="pg-xiaoliuren">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>小六壬</b></div><div className="tt"><h1>小六壬</h1><SealMark char="课" /></div><div className="sub">看眼下这一步落在哪一课</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div className="row"><section className="panel"><div className="ptitle"><h2>起课方式</h2></div><div className="seg"><button type="button" className={mode === 'clock' ? 'on' : ''} onClick={() => setMode('clock')}>按时间</button><button type="button" className={mode === 'num' ? 'on' : ''} onClick={() => setMode('num')}>按数起课</button></div><SolarWhen year={now.getFullYear()} month={month} day={day} hour={hour} minute={0} onChange={(patch) => { if (patch.month != null) setMonth(patch.month); if (patch.day != null) setDay(patch.day); if (patch.hour != null) setHour(patch.hour); }}><div className="frow"><label className="f">月<input className="in" type="number" value={month} onChange={(e) => setMonth(Number(e.target.value))} /></label><label className="f">日<input className="in" type="number" value={day} onChange={(e) => setDay(Number(e.target.value))} /></label><label className="f">时<input className="in" type="number" value={hour} onChange={(e) => setHour(Number(e.target.value))} /></label></div></SolarWhen></section>
<section className="panel c1"><svg className="xiao-wheel" width="440" height="440" viewBox="0 0 440 440" style={{ fontFamily: 'Noto Serif CJK SC', display: 'block', margin: '0 auto', width: 'min(540px, 100%)', height: 'auto' }} aria-label="小六壬宫位"><defs><linearGradient id="pg-xiao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--s1)" /><stop offset="1" stopColor="var(--s2)" /></linearGradient></defs><circle cx="220" cy="220" r="128" fill="none" stroke="#c9a25a" strokeOpacity=".3" strokeDasharray="2 6" />{GODS.map((name,index) => { const points=[[220,92],[330.9,156],[330.9,284],[220,348],[109.1,284],[109.1,156]]; const [x,y]=points[index] ?? [220,92]; const selected=name===cast.hour; return <g key={name}><circle cx={x} cy={y} r="46" fill={selected ? 'url(#pg-xiao)' : 'rgba(18,12,22,.85)'} stroke={selected ? '#e9cf8e' : 'rgba(201,162,90,.4)'} strokeWidth={selected ? 1.5 : 1} /><text x={x} y={y+8} textAnchor="middle" fontSize="24" fontWeight="600" fill={selected ? '#fff3d6' : '#f1dfb2'} letterSpacing="1">{name}</text></g>; })}<text x="220" y="212" textAnchor="middle" fontSize="16" fill="#a8916d" letterSpacing="3">时间起课</text><text x="220" y="252" textAnchor="middle" fontSize="36" fontWeight="600" fill="#f1dfb2" letterSpacing="4">{cast.hour}</text></svg><div className="note xiao-note" style={{ textAlign: 'center' }}>月 {cast.month} · 日 {cast.day} · 时 {cast.hour}</div></section>
        </div>
        <div className="secdiv"><i /><b>解读</b><i /></div><div className="read"><article className="rb"><h3>{cast.hour}</h3><p>月 {cast.month} · 日 {cast.day} · 时 {cast.hour}</p><p>{reading.blocks?.[0]?.body?.join(' ')}</p><p className="note">按当前所选时间与起课方式排盘。</p></article><article className="rb acc"><h3>解读</h3><ReadingPanel reading={reading} /></article></div><div className="ref">内容仅供文化参考</div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

const SIGN_NAME = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const ELEMENT_OF: Record<string, string> = { 白羊: '火', 狮子: '火', 射手: '火', 金牛: '土', 处女: '土', 摩羯: '土', 双子: '风', 天秤: '风', 水瓶: '风', 巨蟹: '水', 天蝎: '水', 双鱼: '水' };
const MODE_OF: Record<string, string> = { 白羊: '本位', 巨蟹: '本位', 天秤: '本位', 摩羯: '本位', 金牛: '固定', 狮子: '固定', 天蝎: '固定', 水瓶: '固定', 双子: '变动', 处女: '变动', 射手: '变动', 双鱼: '变动' };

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
  const sun = chart.planets.find((item) => item.name === '太阳');
  const moon = chart.planets.find((item) => item.name === '月亮');
  const rising = SIGN_NAME[Math.floor((((chart.asc % 360) + 360) % 360) / 30)] ?? '白羊';
  const elements = ['火', '土', '风', '水'].map((name) => [name, chart.planets.filter((item) => ELEMENT_OF[item.sign] === name).length] as const);
  const modes = ['本位', '固定', '变动'].map((name) => [name, chart.planets.filter((item) => MODE_OF[item.sign] === name).length] as const);
  const maxStat = Math.max(1, ...elements.map((item) => item[1]), ...modes.map((item) => item[1]));
  const picked = sun?.sign ?? sunSign(new Date().getMonth() + 1, new Date().getDate()).name;
  const transit = (days: number) => {
    const when = new Date();
    when.setDate(when.getDate() + days);
    return pairSigns(picked, sunSign(when.getMonth() + 1, when.getDate()).name);
  };
  const fortunes = [
    ['今日', transit(0)],
    ['本周', transit(3)],
    ['本月', transit(15)],
  ] as const;
  const sheetRef = useRef<HTMLDivElement>(null);
  return (
    <div className="pg-astro">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>星座</b></div><div className="tt"><h1>星座</h1><SealMark char="星" /></div><div className="sub">行星黄经来自天文库，宫位随时刻与地点而定。</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div className="row"><section className="panel astro-profile"><div className="ptitle"><h2>出生信息</h2></div><p className="note">{draft.name || '未命名'} · 改下面的出生年月日时，星盘跟着重算，也会同步到全站档案。</p><div className="frow astro-birth-row">{([['year','年'],['month','月'],['day','日'],['hour','时'],['minute','分']] as const).map(([key,label]) => <label className="f" key={key}>{label}<input className="in" type="number" value={draft[key]} onChange={(e) => patchDraft({ [key]: Number(e.target.value) })} /></label>)}</div><label className="f">出生地<CityField cityId={draft.cityId} onPick={(place) => { patchDraft(place ? { cityId: place.id, longitude: place.longitude } : { cityId: null }); if (place) { setLat(place.latitude); setLon(place.longitude); } else { const next = placeLongitude(draft.cityId); if (next != null) setLon(next); } }} /></label><div className="frow"><label className="f">纬度<input className="in" type="number" value={lat} onChange={(e) => setLat(Number(e.target.value))} /></label><label className="f">经度<input className="in" type="number" value={lon} onChange={(e) => setLon(Number(e.target.value))} /></label></div><div className="f astro-system">宫位制<div className="seg"><button type="button" className={system === 'whole' ? 'on' : ''} onClick={() => setSystem('whole')}>整宫制</button><button type="button" className={system === 'placidus' ? 'on' : ''} onClick={() => setSystem('placidus')}>普拉西德</button></div></div><div className="card-s astro-summary"><p>太阳 {sun?.sign ?? '—'} · 第 {sun?.house ?? '—'} 宫</p><p>月亮 {moon?.sign ?? '—'} · 第 {moon?.house ?? '—'} 宫</p><p>上升 {rising} · {Math.round(chart.asc)}°</p></div></section><section className="panel c1" ref={sheetRef}><div className="ptitle"><h2>本命星盘</h2><ResultActions text={readingText(reading)} onExport={() => sheetRef.current && void exportNode(sheetRef.current, '揆象-星盘.png')} /></div><ChartWheel chart={chart} /></section></div>
        <div className="row"><StatBars title="四元素" rows={elements} max={maxStat} /><StatBars title="三模式" rows={modes} max={maxStat} /><section className="panel"><div className="ptitle"><h2>相位</h2></div>{chart.aspects.length === 0 ? <p className="note">主要相位（容许度 6°）暂未成相。</p> : <ul className="g">{chart.aspects.slice(0, 6).map((item) => <li className="card-s" key={`${item.a}${item.b}${item.name}`}><b>{item.a}</b> · {item.name} · <b>{item.b}</b> <span>{item.orb}°</span></li>)}</ul>}</section></div>
        <section className="panel"><div className="ptitle"><h2>落座落宫</h2></div><table className="t"><thead><tr><th>行星</th><th>星座</th><th>宫</th><th>行星</th><th>星座</th><th>宫</th></tr></thead><tbody>{Array.from({ length: Math.ceil(chart.planets.length / 2) }, (_, index) => { const leftPlanet = chart.planets[index]; const rightPlanet = chart.planets[index + Math.ceil(chart.planets.length / 2)]; return <tr key={leftPlanet.name}><td className="hd">{leftPlanet.name}</td><td>{leftPlanet.sign}</td><td>第 {leftPlanet.house} 宫</td><td className="hd">{rightPlanet?.name ?? ''}</td><td>{rightPlanet?.sign ?? ''}</td><td>{rightPlanet ? `第 ${rightPlanet.house} 宫` : ''}</td></tr>; })}</tbody></table></section>
        <section className="panel"><div className="ptitle"><h2>行星落宫</h2></div><table className="t"><thead><tr><th>行星</th><th>星座</th><th>宫位</th></tr></thead><tbody>{chart.planets.map((item) => <tr key={item.name}><td>{item.name}</td><td>{item.sign}</td><td>第 {item.house} 宫</td></tr>)}</tbody></table></section>
        <section className="panel"><div className="ptitle"><h2>选择太阳星座</h2></div><div className="g6">{SIGNS.map((item) => <button key={item.name} type="button" className={`card-s ${item.name === picked ? 'onf' : ''}`} onClick={() => { const sample: Record<string,[number,number]>={白羊:[3,21],金牛:[4,20],双子:[5,21],巨蟹:[6,22],狮子:[7,23],处女:[8,23],天秤:[9,23],天蝎:[10,24],射手:[11,23],摩羯:[12,22],水瓶:[1,20],双鱼:[2,19]}; const hit=sample[item.name]; if(hit) patchDraft({month:hit[0],day:hit[1]}); }}><SignLine name={item.name} /><b>{item.name}</b><small>{item.element} · {item.mode}</small></button>)}</div></section>
        <div className="secdiv"><i /><b>解读</b><i /></div><ReadingPanel reading={reading} /><div className="g3">{fortunes.map(([label,item]) => <article key={label} className="panel"><h3>{label}</h3><b>{item.score} / 100</b><div className="bar"><i style={{width:`${item.score}%`}} /></div><p>{item.text}</p></article>)}</div><p className="note">星座分析仅比较所选太阳星座与当前日期太阳星座。</p>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function SignLine({ name }: { name: string }) {
  const paths: Record<string, string> = {
    白羊: 'M6 20c6-8 14-8 20 0M10 12c4 6 8 6 12 0',
    金牛: 'M8 14c0 8 16 8 16 0M12 18v8M20 18v8',
    双子: 'M10 8v16M22 8v16M8 10h16M8 22h16',
    巨蟹: 'M8 12c6 0 6 8 12 8M24 20c-6 0-6-8-12-8',
    狮子: 'M8 20c4-10 12-10 16 0M18 12a4 4 0 1 0 .1 0',
    处女: 'M8 8v12M14 8v12M20 8v12M8 20h14M22 16v8',
    天秤: 'M8 18h16M12 18V10M20 18V10M8 22h16',
    天蝎: 'M8 10v8M14 10v8M20 10v12l4-4',
    射手: 'M8 22L22 8M14 8h8v8M10 20l4 4',
    摩羯: 'M8 10v8c4 4 8 0 8 4M18 14c4 0 6 6 4 8',
    水瓶: 'M6 12c3 3 5 3 8 0s5-3 8 0 5 3 8 0M6 20c3 3 5 3 8 0s5-3 8 0 5 3 8 0',
    双鱼: 'M10 8v16M22 8v16M8 16c8-6 8 6 16 0',
  };
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d={paths[name] ?? 'M8 16h16'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function StatBars({ title, rows, max }: { title: string; rows: ReadonlyArray<readonly [string, number]>; max: number }) {
  return (
    <section className="stat-bars panel">
      <h3 className="serif">{title}</h3>
      {rows.map(([name, count]) => (
        <div key={name} className={`tone-${name}`}><span>{name}</span><div className="track"><i style={{ width: `${max ? (count / max) * 100 : 0}%` }} /></div><em>{count}</em></div>
      ))}
    </section>
  );
}

function YearChart({ rows, yearNow, yuns, hover, onPick }: {
  rows: Array<{ year: number; ganZhi: string; open: number; close: number; high: number; low: number; reason: string }>;
  yearNow: number;
  yuns: Array<{ ganZhi: string; startYear: number; endYear: number }>;
  hover: number;
  onPick: (index: number) => void;
}) {
  const slot = 18;
  const left = 56;
  const vbW = Math.max(640, left + rows.length * slot + 20);
  const yOf = (n: number) => 248 - ((n - 8) / 84) * 200;
  const tone = (close: number) => (close >= 60 ? '#e7c98a' : close <= 48 ? '#8a3a32' : '#8a74b0');
  const current = rows[hover];
  return (
    <div className="kline-chart">
      {current && <p className="kline-tip">{current.year} {current.ganZhi} · {current.close >= 60 ? '吉' : current.close <= 48 ? '凶' : '平'} · {current.reason.slice(0, 42)}</p>}
      <svg viewBox={`0 0 ${vbW} 320`} className="kline" role="img" aria-label="人生走势">
        {[20, 40, 60, 80].map((mark) => (
          <g key={mark}>
            <line x1={left} x2={vbW - 12} y1={yOf(mark)} y2={yOf(mark)} stroke="rgba(246,239,226,.28)" />
            <text x={left - 8} y={yOf(mark) + 4} textAnchor="end" fill="#e7c98a" fontSize="12">{mark}</text>
          </g>
        ))}
        {yuns.map((yun, index) => {
          const from = rows.findIndex((row) => row.year >= yun.startYear);
          const to = rows.findIndex((row) => row.year > yun.endYear);
          if (from < 0) return null;
          const end = to < 0 ? rows.length : to;
          const x = left + from * slot;
          const w = Math.max(slot, (end - from) * slot);
          return <rect key={`${yun.ganZhi}${yun.startYear}`} x={x} y="268" width={w - 2} height="14" fill={index % 2 ? 'rgba(90,56,120,.45)' : 'rgba(196,161,90,.28)'} />;
        })}
        {rows.map((row, index) => {
          const x = left + index * slot + 3;
          const hi = yOf(row.high);
          const lo = yOf(row.low);
          const top = yOf(Math.max(row.open, row.close));
          const bot = yOf(Math.min(row.open, row.close));
          const on = index === hover || row.year === yearNow;
          return (
            <g key={row.year} onMouseEnter={() => onPick(index)} onClick={() => onPick(index)}>
              <rect x={x - 6} y="20" width="24" height="250" fill="transparent" />
              <line x1={x + 5} x2={x + 5} y1={hi} y2={lo} stroke={tone(row.close)} strokeWidth={on ? 2 : 1} />
              <rect x={x} y={top} width="11" height={Math.max(10, bot - top)} rx="2" fill={tone(row.close)} opacity={on ? 1 : 0.9} />
              {index % 5 === 0 && <text x={x + 5} y="306" textAnchor="middle" fill="#f4ead2" fontSize="12">{row.year}</text>}
              {row.year === yearNow && <line x1={x + 5} x2={x + 5} y1="16" y2="264" stroke="#f0dca0" strokeDasharray="3 3" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ChartWheel({ chart }: { chart: ReturnType<typeof natalChart> }) {
  const asc = chart.asc;
  const pt = (lon: number, r: number): [number, number] => {
    const a = ((180 - (lon - asc)) * Math.PI) / 180;
    return [320 + Math.cos(a) * r, 320 + Math.sin(a) * r];
  };
  const placed = spreadPlanets(chart.planets);
  return (
    <svg viewBox="0 0 640 640" className="astro-wheel" role="img" aria-label="本命盘">
      <circle cx="320" cy="320" r="292" fill="rgba(18,8,16,.35)" stroke="#e4d2a8" />
      <circle cx="320" cy="320" r="248" fill="none" stroke="rgba(228,210,168,.45)" />
      <circle cx="320" cy="320" r="188" fill="none" stroke="rgba(228,210,168,.7)" />
      {chart.houses.map((cusp, index) => {
        const [x, y] = pt(cusp, 248);
        const next = chart.houses[(index + 1) % 12] ?? cusp + 30;
        const span = ((next - cusp) % 360 + 360) % 360 || 30;
        const [lx, ly] = pt(cusp + span / 2, 214);
        return (
          <g key={index}>
            <line x1="320" y1="320" x2={x} y2={y} stroke="rgba(228,210,168,.35)" />
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fill="#e4d2a8" fontSize="14">{index + 1}</text>
          </g>
        );
      })}
      {SIGN_NAME.map((name, index) => {
        const [x, y] = pt(index * 30 + 15, 270);
        return <text key={name} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="#f6e7c4" fontSize="17" fontFamily="KX Serif, serif">{name}</text>;
      })}
      {chart.aspects.map((aspect) => {
        const left = chart.planets.find((item) => item.name === aspect.a);
        const right = chart.planets.find((item) => item.name === aspect.b);
        if (!left || !right) return null;
        const major = aspect.name === '合' || aspect.name === '冲' || aspect.name === '刑';
        const [x1, y1] = pt(left.lon, 150);
        const [x2, y2] = pt(right.lon, 150);
        return <line key={`${aspect.a}${aspect.b}${aspect.name}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={major ? '#c4453c' : 'rgba(228,210,168,.75)'} strokeWidth={major ? 1.4 : 0.8} />;
      })}
      {placed.map((planet) => {
        const [tx, ty] = pt(planet.lon, 188);
        const [x, y] = pt(planet.lon, planet.radius);
        return (
          <g key={planet.name}>
            {planet.radius !== 188 && <line x1={tx} y1={ty} x2={x} y2={y} stroke="rgba(246,231,196,.7)" strokeWidth="0.8" />}
            <circle cx={x} cy={y} r="13" fill="#1a0c16" stroke="#e4d2a8" />
            <PlanetMark name={planet.name} x={x} y={y} />
          </g>
        );
      })}
      <circle cx="320" cy="320" r="86" fill="#120810" stroke="#e4d2a8" />
      <rect x="262" y="292" width="116" height="56" rx="8" fill="#120810" />
      <text x="320" y="316" textAnchor="middle" fill="#f6e7c4" fontSize="16" fontFamily="KX Serif, serif">上升</text>
      <text x="320" y="338" textAnchor="middle" fill="#e4d2a8" fontSize="15">{SIGN_NAME[Math.floor((((asc % 360) + 360) % 360) / 30)]}</text>
    </svg>
  );
}

function spreadPlanets(planets: ReturnType<typeof natalChart>['planets']) {
  const order = [...planets].sort((a, b) => a.lon - b.lon);
  const tier = order.map(() => 0);
  const radii = [174, 144, 204, 116, 230];
  for (let i = 0; i < order.length; i += 1) {
    const used = new Set<number>();
    for (let j = 0; j < i; j += 1) {
      const gap = Math.abs(order[i]!.lon - order[j]!.lon);
      if (Math.min(gap, 360 - gap) < 18) used.add(tier[j] ?? 0);
    }
    let pick = 0;
    while (used.has(pick) && pick < radii.length - 1) pick += 1;
    tier[i] = pick;
  }
  return order.map((planet, index) => ({ ...planet, radius: radii[tier[index] ?? 0] ?? 176 }));
}

function PlanetMark({ name, x, y }: { name: string; x: number; y: number }) {
  const d: Record<string, string> = {
    太阳: 'M0 0m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M0-7v3M0 4v3M-7 0h3M4 0h3',
    月亮: 'M2-5a5 5 0 1 0 0 10a4 4 0 1 1 0-10',
    水星: 'M0-6v2M-3-5h6M0-3a3 3 0 1 0 .1 0M0 0v3M-2 4h4',
    金星: 'M0-5a3 3 0 1 0 .1 0M0-2v6M-3 1h6',
    火星: 'M2-2a3.2 3.2 0 1 0 .1 0M4-4l3-3M5-7h3v3',
    木星: 'M-3-5h6M-1-5v10M-4 1h5',
    土星: 'M-1-6v12M-1-2h6M3-2v6',
    天王星: 'M0-6v12M-4-1h8M0-6a2 2 0 1 0 .1 0',
    海王星: 'M0-6v12M-4 2h8M-3-6l3 4 3-4',
    冥王星: 'M-2-5a2 2 0 1 0 .1 0M-2-3v8M-2 1h5',
  };
  return <path d={d[name] ?? 'M0-4v8M-4 0h8'} transform={`translate(${x} ${y}) scale(1.3)`} fill="none" stroke="#f6e7c4" strokeWidth="0.95" strokeLinecap="round" />;
}

const TRI_BITS: Record<string, string> = { 乾: '111', 兑: '110', 离: '101', 震: '100', 巽: '011', 坎: '010', 艮: '001', 坤: '000' };

function HexFig({ upper, lower, moving }: { upper: string; lower: string; moving?: number }) {
  const bits = `${TRI_BITS[lower] ?? '000'}${TRI_BITS[upper] ?? '000'}`;
  const rows = [...bits].reverse();
  return (
    <svg className="hex-fig" viewBox="0 0 88 78" aria-hidden="true">
      {rows.map((bit, index) => {
        const y = 6 + index * 12;
        const hot = moving != null && 6 - index === moving;
        const fill = hot ? '#d07070' : '#e7c98a';
        return bit === '1'
          ? <rect key={index} x="10" y={y} width="68" height="6" rx="1" fill={fill} />
          : <g key={index}><rect x="10" y={y} width="28" height="6" rx="1" fill={fill} /><rect x="50" y={y} width="28" height="6" rx="1" fill={fill} /></g>;
      })}
    </svg>
  );
}

export function ZheriPage() {
  const { draft } = useProfiles();
  const today = new Date();
  const [activity, setActivity] = useState('marry');
  const [days, setDays] = useState(30);
  const [avoid, setAvoid] = useState(true);
  const resultRef = useRef<HTMLDivElement>(null);
  const branch = useMemo(() => {
    try { return chartBazi(profileToBirth(draft)).pillars[0]?.zhi ?? ''; } catch { return ''; }
  }, [draft]);
  const list = useMemo(() => {
    const start = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + days);
    return pickDays(activity, start, { year: endDate.getFullYear(), month: endDate.getMonth() + 1, day: endDate.getDate() }, avoid ? branch : null).slice(0, 12);
  }, [activity, days, avoid, branch, today]);
  const text = list.map((day) => `${day.year}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')} ${day.score} ${day.reasons.join(' ')}`).join('\n');
  return (
    <div className="pg-zheri">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>择日</b></div><div className="tt"><h1>择日</h1><SealMark char="日" /></div><div className="sub">看哪一天适合办这件事</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <section className="panel">
        <div className="ptitle"><h2>事项</h2></div>
        <div className="pills" role="radiogroup" aria-label="事项">
          {ACTIVITIES.map((item) => <button key={item.id} type="button" className={`pill ${activity === item.id ? 'on' : ''}`} onClick={() => setActivity(item.id)}>{item.label}</button>)}
        </div>
        <div className="zheri-filters">
          <label className="f zheri-range"><span className="lb">范围（天）</span><div className="in"><input type="number" min={7} max={120} value={days} onChange={(e) => setDays(Number(e.target.value))} /><span className="u">天</span></div></label>
          <label className="ck zheri-avoid"><i className={avoid ? 'on' : ''} /><input type="checkbox" checked={avoid} onChange={(e) => setAvoid(e.target.checked)} />避开冲年支{branch}</label>
        </div>
      </section>
      <section className="panel" id="result">
        <div className="ptitle"><h2>吉日</h2><div className="rt"><div className="tools"><ResultActions text={`${text}\n\n仅供文化参考`} onExport={() => resultRef.current && void exportNode(resultRef.current, '揆象-择日.png')} /></div></div></div>
        <div ref={resultRef} className="zheri-table-wrap">
        <table className="t zheri-table">
          <thead><tr><th style={{ width: 140 }}>日期</th><th style={{ width: 140 }}>分</th><th>理由</th></tr></thead>
          <tbody>{list.map((day) => <tr key={`${day.year}${day.month}${day.day}`}><td className="hd zheri-date">{day.year}-{String(day.month).padStart(2, '0')}-{String(day.day).padStart(2, '0')}</td><td><div className="zheri-score"><b>{day.score}</b><div className="bar"><i style={{ width: `${Math.max(8, Math.min(100, day.score))}%` }} /></div></div></td><td>{day.reasons.join('，')}</td></tr>)}</tbody>
        </table>
        {list.length === 0 && <p className="note">这段日子里没有同时宜该事、又不冲所避的日子。可以放宽范围。</p>}
        </div>
      </section>
      <div className="secdiv"><i /><b>解读</b><i /></div>
      <div className="read"><article className="rb acc full"><h3>化解与趋避</h3><p>为什么：分数来自宜忌、黄黑道、建除和是否冲生辰，所以分高只是条文较顺。怎么做：优先用分高的日子，必须用低分日时把事情缩到半天，并避开日支所冲的时辰。</p></article></div>
      <div className="ref">仅供文化参考</div>
      </main>
      <footer className="foot"><span>揆象 · 择时而行</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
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
  const birth = useMemo(() => {
    try { return chartBazi(profileToBirth(draft)); } catch { return null; }
  }, [draft]);
  const lucky: Record<string, { color: string; direction: string; number: string }> = {
    木: { color: '青', direction: '东', number: '三' },
    火: { color: '赤', direction: '南', number: '二' },
    土: { color: '黄', direction: '中', number: '五' },
    金: { color: '白', direction: '西', number: '四' },
    水: { color: '玄', direction: '北', number: '一' },
  };
  const favored = birth?.strength.favored[0] ?? '土';
  const luck = lucky[favored] ?? lucky['土'];
  const elementRows = birth ? Object.entries(birth.strength.scores) : [];
  const elementTotal = elementRows.reduce((sum, [, score]) => sum + score, 0) || 1;
  const godRows = birth ? (() => {
    const counts = new Map<string, number>();
    for (const pillar of birth.pillars) {
      if (pillar.shiShen && pillar.key !== 'day') counts.set(pillar.shiShen, (counts.get(pillar.shiShen) ?? 0) + 1);
      for (const hidden of pillar.hide) counts.set(hidden.shiShen, (counts.get(hidden.shiShen) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  })() : [];
  const maxGod = Math.max(1, ...godRows.map(([, count]) => count));
  const rareStars = birth?.shenSha ?? [];
  const activeYun = birth?.daYun.find((item) => current && current.year >= item.startYear && current.year <= item.endYear) ?? birth?.daYun[1];
  function poster() {
    if (!birth) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1080;
    const pen = canvas.getContext('2d');
    if (!pen) return;
    pen.fillStyle = '#f6efe2';
    pen.fillRect(0, 0, 720, 1080);
    pen.strokeStyle = '#8c6a32';
    pen.lineWidth = 3;
    pen.strokeRect(36, 36, 648, 1008);
    pen.strokeRect(52, 52, 616, 976);
    pen.fillStyle = '#2a160c';
    pen.font = '64px serif';
    pen.fillText('揆象', 84, 150);
    pen.font = '28px sans-serif';
    pen.fillStyle = '#6b4a28';
    pen.fillText('生辰', 230, 142);
    pen.beginPath();
    pen.arc(590, 132, 34, 0, Math.PI * 2);
    pen.strokeStyle = '#c4453c';
    pen.lineWidth = 2;
    pen.stroke();
    pen.fillStyle = '#c4453c';
    pen.font = '28px serif';
    pen.fillText('生', 576, 142);
    pen.fillStyle = '#2a160c';
    pen.font = '24px sans-serif';
    pen.fillText(birth.lunarText, 84, 210);
    pen.fillText(draft.name || '未署名', 84, 248);
    birth.pillars.forEach((pillar, index) => {
      const x = 84 + index * 140;
      pen.strokeStyle = '#c4a15a';
      pen.strokeRect(x, 290, 120, 150);
      pen.fillStyle = '#6b4a28';
      pen.font = '18px sans-serif';
      pen.fillText(pillar.label, x + 36, 320);
      pen.fillStyle = '#2a160c';
      pen.font = '36px serif';
      pen.fillText(pillar.ganZhi, x + 18, 390);
    });
    const cards = [
      ['命局', birth.strength.label],
      ['喜用神', birth.strength.favored.join('、')],
      ['幸运色', luck.color],
      ['方位', luck.direction],
      ['数字', luck.number],
    ];
    cards.forEach(([label, value], index) => {
      const x = 84 + (index % 3) * 180;
      const y = 500 + Math.floor(index / 3) * 90;
      pen.fillStyle = '#fffaf2';
      pen.fillRect(x, y, 164, 72);
      pen.strokeStyle = '#c4a15a';
      pen.strokeRect(x, y, 164, 72);
      pen.fillStyle = '#6b4a28';
      pen.font = '16px sans-serif';
      pen.fillText(label, x + 16, y + 28);
      pen.fillStyle = '#2a160c';
      pen.font = '24px serif';
      pen.fillText(value, x + 16, y + 56);
    });
    pen.fillStyle = '#6b4a28';
    pen.font = '16px sans-serif';
    pen.fillText('五行来自这张盘的强弱，不是另造的幸运签。', 84, 760);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `揆象-生辰-${draft.name}.png`;
    link.click();
  }
  const yearNow = new Date().getFullYear();
  return (
    <div className="pg-kline">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>生辰</b></div><div className="tt"><h1>生辰</h1><SealMark char="生" /></div><div className="sub">流年 · 看哪几年宜进、哪几年宜守</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        {birth && <div className="row kline-profile-row"><section className="panel c1 kline-profile"><div className="ptitle"><h2>个人档案</h2><div className="rt"><ResultActions text={`个人档案 ${draft.name || '未署名'} · ${birth.lunarText}\n${birth.pillars.map((pillar) => `${pillar.label} ${pillar.ganZhi}`).join(' ')}`} onExport={poster} /></div></div><div className="kline-profile-inner"><dl className="kv"><dt>命例</dt><dd>{draft.name || '未署名'} · {draft.gender === 'male' ? '男' : '女'}</dd><dt>生辰</dt><dd>{birth.clockText}</dd><dt>命局</dt><dd>{birth.strength.label}</dd><dt>喜用</dt><dd>{birth.strength.favored.join('、')} · {luck.color} · {luck.direction} · {luck.number}</dd></dl><div className="kline-profile-actions"><button className="btn g wide" type="button" onClick={() => { window.history.pushState(null, '', '/records'); window.dispatchEvent(new PopStateEvent('popstate')); }}>编辑档案</button><button className="btn p wide" type="button" onClick={poster}>生成生辰海报</button></div></div><p className="note kline-profile-note">生辰盘在这一页现算，档案改了这里跟着变。</p></section></div>}
        {birth && <div className="row kline-core-row"><section className="panel c1"><div className="ptitle"><h2>五行能量流转</h2></div><p className="note kline-section-note">按这张盘的天干和藏干权重</p><div className="kline-elements"><svg className="kline-donut" viewBox="0 0 240 240" role="img" aria-label="五行能量分布">{elementRows.reduce((state, [name, score]) => { const radius=78; const circumference=2*Math.PI*radius; const portion=Number(score)/elementTotal; const color=({木:'#5fa36a',火:'#d0573e',土:'#c9a25a',金:'#e6d6a8',水:'#4f7fb8'} as Record<string,string>)[name] ?? '#c9a25a'; state.nodes.push(<circle key={name} cx="120" cy="120" r={radius} fill="none" stroke={color} strokeWidth="26" strokeDasharray={`${portion*circumference} ${circumference}`} strokeDashoffset={-state.offset} transform="rotate(-90 120 120)" />); state.offset += portion*circumference; return state; }, { nodes: [] as ReactNode[], offset: 0 }).nodes}<circle cx="120" cy="120" r="54" fill="rgba(18,12,22,.6)" stroke="rgba(201,162,90,.35)"/><text x="120" y="116" textAnchor="middle" className="kline-donut-stem">{birth.pillars[2].gan}</text><text x="120" y="143" textAnchor="middle" className="kline-donut-caption">日主</text></svg><div className="kline-element-bars">{elementRows.map(([name, score]) => { const color=({木:'#5fa36a',火:'#d0573e',土:'#c9a25a',金:'#e6d6a8',水:'#4f7fb8'} as Record<string,string>)[name] ?? '#c9a25a'; const percent=Math.round(Number(score)/elementTotal*100); return <div className="kline-element-row" key={name}><i style={{ background: color }} /><span className="hd">{name}</span><div className="bar"><i style={{ width: `${percent}%`, background: color }} /></div><b>{percent}%</b></div>; })}</div></div><div className="pills kline-tags"><span className="tag f">{birth.strength.band}</span><span className="tag grn">喜用 {birth.strength.favored.join('、')}</span><span className="tag">日主 {birth.strength.dayMaster}{birth.strength.dayElement}</span></div><p className="note kline-strength-note">{birth.strength.note} {birth.strength.bridge}</p></section><section className="panel kline-pillar-panel"><div className="ptitle"><h2>专业四柱排盘</h2></div><table className="t sz"><thead><tr><th></th>{birth.pillars.map((pillar) => <th key={pillar.key}>{pillar.label}</th>)}</tr></thead><tbody><tr><th>天干</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.gan}</td>)}</tr><tr><th>地支</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.zhi}</td>)}</tr><tr><th>藏干</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.hide.map((item) => item.gan).join('')}</td>)}</tr><tr><th>十神</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.shiShen || '日主'}</td>)}</tr><tr><th>纳音</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.naYin}</td>)}</tr><tr><th>星运</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.diShi}</td>)}</tr><tr><th>空亡</th>{birth.pillars.map((pillar) => <td key={pillar.key}>{pillar.xunKong}</td>)}</tr></tbody></table></section></div>}
        {birth && <section className="panel kline-yun-panel"><div className="ptitle"><h2>大运 / 流年</h2></div><div className="g4 kline-yun-grid">{birth.daYun.filter((row) => row.ganZhi).slice(1, 9).map((row) => <button key={row.index} type="button" className={`card-s kline-yun-card ${row === activeYun ? 'onf' : ''}`} onClick={() => { const idx=rows.findIndex((item) => item.year >= row.startYear && item.year <= row.endYear); if(idx>=0)setHover(idx); }}><span className="hd">{row.ganZhi}</span><span className="note">{row.startAge}–{row.endAge}岁</span></button>)}</div><div className="pills kline-flow-pills">{(activeYun?.liuNian.filter((row) => row.ganZhi).slice(0,10) ?? []).map((row) => <button key={row.year} type="button" className={`pill ${current?.year === row.year ? 'on' : ''}`} onClick={() => { const idx=rows.findIndex((item) => item.year === row.year); if(idx>=0)setHover(idx); }}>{row.ganZhi}</button>)}</div><p className="note kline-yun-note">大运干支和流年干支来自这张盘。折线只在有流年开收时画出，不另造事业、财运分数。</p></section>}
        {birth && <div className="row kline-detail-row"><section className="panel c1"><div className="ptitle"><h2>十神占比</h2></div>{godRows.map(([name,count]) => <div className="br" key={name}><span>{name}</span><div className="bar"><i style={{ width: `${count/maxGod*100}%` }} /></div><b>{count}</b></div>)}<p className="note kline-detail-note">根数是四柱天干加藏干，柱高按本盘最多的一项。</p></section><section className="panel c1"><div className="ptitle"><h2>神煞稀有度</h2></div><div className="g2 kline-shensha-grid">{rareStars.map((item) => <article className="card-s" key={`${item.name}-${item.where}`}><div className="hd">{item.name}</div><div className="note"><span className={`tag ${item.where.includes('、') ? '' : 'f'}`}>{item.where.includes('、') ? '本盘多见' : '本盘少见'}</span>{item.where}</div></article>)}</div><p className="note kline-detail-note">稀有只比这张盘里的落点数，不写人口百分比。</p></section></div>}
        <section className="panel kline-year-panel"><div className="ptitle"><h2>流年走势</h2><div className="tools"><ResultActions text={text} onExport={poster} /></div></div><p className="note kline-section-note">点或悬停某一根，看当年理由与化解。导出图片含盘面和当前这一年。</p><YearChart rows={rows} yearNow={yearNow} yuns={birth?.daYun ?? []} hover={hover} onPick={setHover} /></section>
        {current && <><div className="secdiv"><i /><b>解读</b><i /></div><div className="read"><article className="rb acc full"><h3>{current.year} · {current.ganZhi}</h3><p>{current.reason}</p><p>{current.remedy}</p></article></div><ReadingPanel reading={{ blocks: [{ id: 'remedy', title: '化解与趋避', body: [current.remedy, current.reason] }] }} /></>}
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
