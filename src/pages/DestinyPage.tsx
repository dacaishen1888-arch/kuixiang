import { useMemo } from 'react';
import type { RouteId } from '../components/nav-data.ts';
import { SealMark } from '../components/SealMark.tsx';
import { MysteryIntro } from '../components/MysteryIntro.tsx';
import { chartBazi } from '../lib/bazi.ts';
import { chartZiwei } from '../lib/ziwei.ts';
import { cityLatitude, natalChart } from '../lib/astrochart.ts';
import { candlesOf } from '../lib/kline.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import './destiny.css';

const SIGN_NAME = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const ELEMENTS = ['木', '火', '土', '金', '水'] as const;

export function DestinyPage({ go }: { go: (id: RouteId) => void }) {
  const { draft, patchDraft } = useProfiles();
  const nowYear = new Date().getFullYear();
  const data = useMemo(() => {
    try {
      const birth = profileToBirth(draft);
      const bazi = chartBazi(birth);
      const ziwei = chartZiwei(birth, nowYear);
      const date = new Date(Date.UTC(draft.year, draft.month - 1, draft.day, draft.hour - 8, draft.minute));
      const astro = natalChart(date, draft.longitude ?? 116.4, cityLatitude(draft.cityId), 'whole');
      const candles = candlesOf(bazi);
      return { bazi, ziwei, astro, candles };
    } catch {
      return null;
    }
  }, [draft, nowYear]);

  const head = (
    <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => go('desk')}>首页</button> · <b>窥探命运</b></div><div className="tt"><h1>窥探命运</h1><SealMark char="命" /></div><div className="sub">八字 · 紫微 · 星盘，三盘合看一生</div><div className="rule"><i /><s /><i /></div></header>
  );
  const foot = <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>;

  if (!data) {
    return <div className="pg-destiny"><MysteryIntro variant="destiny" />{head}<main className="wrap"><section className="panel"><p className="note">生辰档案不完整，先去补全出生年月日时。</p><button className="btn p" type="button" onClick={() => go('bazi')}>去填生辰</button></section></main>{foot}</div>;
  }
  const { bazi, ziwei, astro, candles } = data;
  const sun = astro.planets.find((p) => p.name === '太阳');
  const moon = astro.planets.find((p) => p.name === '月亮');
  const rising = SIGN_NAME[Math.floor((((astro.asc % 360) + 360) % 360) / 30)] ?? '白羊';
  const lifePalace = ziwei.palaces.find((p) => p.name === '命宫') ?? ziwei.palaces[0];
  const maxScore = Math.max(1, ...ELEMENTS.map((e) => bazi.strength.scores[e]));
  const age = nowYear - draft.year;
  const future = candles.filter((c) => c.year >= nowYear && c.year <= nowYear + 24);
  const keyYears = [...future].sort((a, b) => Math.abs(b.close - b.open) - Math.abs(a.close - a.open)).slice(0, 6).sort((a, b) => a.year - b.year);
  const thisYear = candles.find((c) => c.year === nowYear);

  return (
    <div className="pg-destiny">
      <MysteryIntro variant="destiny" />
      {head}
      <main className="wrap">
        <section className="panel destiny-hero">
          <div className="destiny-who">
            <div className="hd destiny-name">{draft.name || '未命名'}<span>{draft.gender === 'female' ? '女' : '男'} · {age} 岁</span></div>
            <p className="note">{bazi.solarText} · {bazi.lunarText} · 属{bazi.zodiac}</p>
            <div className="frow destiny-birth">
              {([['year', '年'], ['month', '月'], ['day', '日'], ['hour', '时'], ['minute', '分']] as const).map(([key, label]) => (
                <label className="f" key={key}>{label}<input className="in" type="number" value={draft[key]} onChange={(e) => patchDraft({ [key]: Number(e.target.value) })} /></label>
              ))}
            </div>
            <p className="note">改生辰即时重算，并同步全站档案。</p>
          </div>
          <div className="destiny-pillars">
            {bazi.pillars.map((p) => <div className="destiny-pillar" key={p.key}><span>{p.label}</span><b>{p.ganZhi}</b><small>{p.shiShen || '日主'} · {p.naYin}</small></div>)}
          </div>
        </section>

        <div className="g3 destiny-cards">
          <article className="panel destiny-card">
            <div className="ptitle"><h2>八字</h2><div className="rt"><button type="button" className="destiny-link" onClick={() => go('bazi')}>详盘 ›</button></div></div>
            <p className="destiny-big">{bazi.strength.dayMaster}{bazi.strength.dayElement}<span>{bazi.strength.band}</span></p>
            <p className="note">{bazi.strength.note}</p>
            <p className="note">喜用 {bazi.strength.favored.join('、') || '—'} · 忌 {bazi.strength.avoid.join('、') || '—'}</p>
            <div className="destiny-elements">
              {ELEMENTS.map((e) => <div className="destiny-el" key={e}><span>{e}</span><div className="bar"><i style={{ width: `${Math.round((bazi.strength.scores[e] / maxScore) * 100)}%` }} /></div><b>{bazi.strength.scores[e]}</b></div>)}
            </div>
          </article>
          <article className="panel destiny-card">
            <div className="ptitle"><h2>紫微</h2><div className="rt"><button type="button" className="destiny-link" onClick={() => go('ziwei')}>详盘 ›</button></div></div>
            <p className="destiny-big">{lifePalace?.major.map((s) => s.name).join(' ') || '命宫无主星'}<span>{ziwei.fiveElements}</span></p>
            <p className="note">命宫在{lifePalace?.branch} · 身宫{ziwei.bodyBranch} · 命主{ziwei.soul} · 身主{ziwei.body}</p>
            <p className="note">{nowYear} 流年{ziwei.flow.stem}{ziwei.flow.branch}，四化 {ziwei.flow.mutagen.join('、') || '—'}</p>
            <div className="destiny-palaces">
              {ziwei.palaces.slice(0, 6).map((p) => <span key={p.name}>{p.name}<b>{p.major.map((s) => s.name).join(' ') || '空'}</b></span>)}
            </div>
          </article>
          <article className="panel destiny-card">
            <div className="ptitle"><h2>星盘</h2><div className="rt"><button type="button" className="destiny-link" onClick={() => go('astro')}>详盘 ›</button></div></div>
            <p className="destiny-big">{sun?.sign ?? '—'}座<span>上升{rising}</span></p>
            <p className="note">太阳{sun?.sign}第{sun?.house}宫 · 月亮{moon?.sign}第{moon?.house}宫 · 上升{rising} {Math.round(astro.asc)}°</p>
            <div className="destiny-palaces">
              {astro.planets.slice(0, 6).map((p) => <span key={p.name}>{p.name}<b>{p.sign} · {p.house}宫</b></span>)}
            </div>
            <p className="note">主要相位 {astro.aspects.length} 组{astro.aspects[0] ? `，最紧 ${astro.aspects[0].a}${astro.aspects[0].name}${astro.aspects[0].b}` : ''}</p>
          </article>
        </div>

        <section className="panel">
          <div className="ptitle"><h2>人生阶段</h2><div className="rt">{bazi.yunLabel} · {bazi.start.years}岁{bazi.start.months}月起运</div></div>
          <div className="destiny-timeline">
            {bazi.daYun.map((yun) => {
              const current = nowYear >= yun.startYear && nowYear <= yun.endYear;
              const palace = ziwei.palaces.find((p) => yun.startAge >= p.decadal[0] && yun.startAge <= p.decadal[1]);
              return (
                <article className={`destiny-stage${current ? ' now' : ''}`} key={yun.index}>
                  <span className="destiny-stage-age">{yun.startAge}–{yun.endAge}岁</span>
                  <b>{yun.ganZhi ? `${yun.ganZhi}运` : '童限'}</b>
                  <small>{yun.startYear}–{yun.endYear}{palace ? ` · 紫微${palace.name}限` : ''}</small>
                  {current && <em>当前</em>}
                </article>
              );
            })}
          </div>
        </section>

        <div className="row destiny-lower">
          <section className="panel c1">
            <div className="ptitle"><h2>关键年份</h2><div className="rt"><button type="button" className="destiny-link" onClick={() => go('kline')}>人生K线 ›</button></div></div>
            {thisYear && <p className="note">今年 {thisYear.year} {thisYear.ganZhi}：{thisYear.reason}。{thisYear.remedy}</p>}
            <ul className="destiny-years">
              {keyYears.map((c) => <li key={c.year}><b>{c.year}</b><span>{c.ganZhi} · {c.year - draft.year}岁</span><em className={c.close >= c.open ? 'up' : 'down'}>{c.close >= c.open ? '▲' : '▼'} {Math.abs(c.close - c.open)}</em><p>{c.reason}</p></li>)}
            </ul>
          </section>
          <section className="panel destiny-advice">
            <div className="ptitle"><h2>合看一句</h2></div>
            <p className="destiny-quote">{bazi.strength.bridge}</p>
            <p className="note">日主{bazi.strength.dayMaster}{bazi.strength.dayElement}{bazi.strength.band}，紫微命宫{lifePalace?.major.map((s) => s.name).join('、') || '借对宫'}坐镇，太阳{sun?.sign}、上升{rising}。三盘指向同一件事：顺着喜用{bazi.strength.favored.join('、')}走，避开{bazi.strength.avoid.join('、')}硬碰的年份。</p>
            <div className="destiny-actions">
              <button className="btn g sm" type="button" onClick={() => go('bazi')}>八字</button>
              <button className="btn g sm" type="button" onClick={() => go('ziwei')}>紫微</button>
              <button className="btn g sm" type="button" onClick={() => go('kline')}>K线</button>
              <button className="btn g sm" type="button" onClick={() => go('xiangwei')}>观象入微</button>
            </div>
          </section>
        </div>
        <p className="ref">三盘为同一生辰的不同读法，仅供文化参考</p>
      </main>
      {foot}
    </div>
  );
}
