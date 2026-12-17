import { useEffect, useMemo, useState } from 'react';
import type { RouteId } from '../components/nav-data.ts';
import { SealMark } from '../components/SealMark.tsx';
import { MysteryIntro } from '../components/MysteryIntro.tsx';
import { dayPage } from '../lib/almanac.ts';
import { natalChart } from '../lib/astrochart.ts';
import { sayingFor } from '../lib/daily.ts';
import { useProfiles } from '../state.tsx';
import './xiangwei.css';

function shift(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
function phaseName(diff: number) {
  const d = ((diff % 360) + 360) % 360;
  if (d < 22.5 || d >= 337.5) return '朔 · 新月';
  if (d < 67.5) return '娥眉月';
  if (d < 112.5) return '上弦月';
  if (d < 157.5) return '盈凸月';
  if (d < 202.5) return '望 · 满月';
  if (d < 247.5) return '亏凸月';
  if (d < 292.5) return '下弦月';
  return '残月';
}

export function XiangweiPage({ go }: { go: (id: RouteId) => void }) {
  const { draft } = useProfiles();
  const [offset, setOffset] = useState(0);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);
  const date = shift(clock, offset);
  const page = useMemo(() => dayPage(date.getFullYear(), date.getMonth() + 1, date.getDate()), [date.getFullYear(), date.getMonth(), date.getDate()]);
  const sky = useMemo(() => natalChart(date, draft.longitude ?? 116.4, 39.9, 'whole'), [date.getTime(), draft.longitude]);
  const sun = sky.planets.find((p) => p.name === '太阳');
  const moon = sky.planets.find((p) => p.name === '月亮');
  const moonAge = ((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % 29.53058867;
  const phase = phaseName((moonAge / 29.53058867) * 360);
  const nextJie = useMemo(() => {
    for (let i = 1; i <= 40; i += 1) {
      const d = shift(date, i);
      const p = dayPage(d.getFullYear(), d.getMonth() + 1, d.getDate());
      if (p.jieqi) return { name: p.jieqi, days: i, text: `${d.getMonth() + 1}月${d.getDate()}日` };
    }
    return null;
  }, [date.getTime()]);
  const hour = clock.getHours();
  const saying = sayingFor(date);
  const clashMine = page.chong.includes('冲');

  return (
    <div className="pg-xiangwei">
      <MysteryIntro variant="xiangwei" />
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => go('desk')}>首页</button> · <b>观象入微</b></div><div className="tt"><h1>观象入微</h1><SealMark char="微" /></div><div className="sub">观象台 · 今日天象细察</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel xiangwei-hero">
          <div className="xiangwei-date">
            <div className="xiangwei-day">{date.getDate()}</div>
            <div>
              <div className="hd xiangwei-lunar">{page.lunarText.replace(/^.*年/, '')} · 周{page.week}</div>
              <p className="note">{page.yearGz}年 {page.monthGz}月 {page.dayGz}日 · 属{page.zodiac} · {page.zhiXing}日 · 天神{page.tianShenLuck}</p>
              <p className="note">{page.jieqi ? `今日${page.jieqi}` : `上一节气${page.prevJie}`}{nextJie ? ` · 距${nextJie.name}还有 ${nextJie.days} 天（${nextJie.text}）` : ''}</p>
            </div>
          </div>
          <div className="xiangwei-nav">
            <button className="btn g sm" type="button" onClick={() => setOffset(offset - 1)}>前一日</button>
            <button className="btn g sm" type="button" onClick={() => setOffset(0)} disabled={offset === 0}>回到今日</button>
            <button className="btn g sm" type="button" onClick={() => setOffset(offset + 1)}>后一日</button>
          </div>
        </section>

        <div className="g3 xiangwei-cards">
          <article className="panel">
            <div className="ptitle"><h2>日月</h2></div>
            <p className="xiangwei-big">{phase}</p>
            <p className="note">太阳在{sun?.sign} {Math.round((sun?.lon ?? 0) % 30)}° · 月亮在{moon?.sign} {Math.round((moon?.lon ?? 0) % 30)}°</p>
            <p className="note">月龄约 {moonAge.toFixed(1)} 天，细察今日星空的明暗。</p>
          </article>
          <article className="panel">
            <div className="ptitle"><h2>宜忌</h2><div className="rt"><button type="button" className="xiangwei-link" onClick={() => go('almanac')}>黄历 ›</button></div></div>
            <p className="xiangwei-yi">宜 {page.yi.slice(0, 8).join(' ')}</p>
            <p className="xiangwei-ji">忌 {page.ji.slice(0, 8).join(' ')}</p>
            <p className="note">{page.chong} 煞{page.sha}{clashMine ? '' : ''} · 彭祖{page.pengZuGan}，{page.pengZuZhi}</p>
          </article>
          <article className="panel">
            <div className="ptitle"><h2>方位</h2></div>
            <p className="xiangwei-big">{page.cai.split('（')[0]}</p>
            <p className="note">财神 {page.cai}<br />喜神 {page.xi}<br />福神 {page.fu}</p>
          </article>
        </div>

        <section className="panel">
          <div className="ptitle"><h2>今日行星</h2><div className="rt">按{draft.longitude ? '档案经度' : '北京'}推算</div></div>
          <div className="xiangwei-planets">
            {sky.planets.map((p) => <div className="xiangwei-planet" key={p.name}><span>{p.name}</span><b>{p.sign}</b><small>{Math.round(p.lon % 30)}° · {p.house}宫</small></div>)}
          </div>
          {sky.aspects.length > 0 && <p className="note">今日相位：{sky.aspects.slice(0, 5).map((a) => `${a.a}${a.name}${a.b}`).join(' · ')}</p>}
        </section>

        <section className="panel">
          <div className="ptitle"><h2>十二时辰</h2><div className="rt">现在 {clock.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' })}</div></div>
          <div className="xiangwei-hours">
            {page.times.map((t) => {
              const startHour = Number(t.range.slice(0, 2));
              const active = offset === 0 && hour >= startHour && hour < startHour + 2;
              return <article className={`xiangwei-hour${active ? ' now' : ''}${t.luck === '凶' ? ' bad' : ''}`} key={`${t.ganZhi}${t.range}`}><b>{t.ganZhi}</b><span>{t.range}</span><small>{t.luck}{active ? ' · 当下' : ''}</small></article>;
            })}
          </div>
        </section>

        <div className="row xiangwei-lower">
          <section className="panel c1">
            <div className="ptitle"><h2>吉神凶煞</h2></div>
            <p className="note">吉神 {page.jiShen.join('、') || '—'}</p>
            <p className="note">凶煞 {page.xiongSha.join('、') || '—'}</p>
          </section>
          <section className="panel xiangwei-saying">
            <div className="ptitle"><h2>今日一句</h2></div>
            <p className="xiangwei-quote">「{saying.line}」</p>
            <p className="note">{saying.source} · {saying.gloss}</p>
            <div className="xiangwei-actions">
              <button className="btn g sm" type="button" onClick={() => go('almanac')}>黄历</button>
              <button className="btn g sm" type="button" onClick={() => go('astro')}>星盘</button>
              <button className="btn g sm" type="button" onClick={() => go('destiny')}>窥探命运</button>
            </div>
          </section>
        </div>
        <p className="ref">天象为本地推算，仅供文化参考</p>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
