import { useMemo, useState } from 'react';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type RouteId } from '../components/nav-data.ts';
import { dayPage } from '../lib/almanac.ts';
import { chartBazi } from '../lib/bazi.ts';
import { Dipper } from '../components/Dipper.tsx';
import { LogoMark } from '../components/Logo.tsx';
import { CityField } from '../components/CityField.tsx';
import { candlesOf } from '../lib/kline.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { markChartScroll } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

export function DeskPage({ go }: { go: (id: RouteId) => void }) {
  const { draft, patchDraft } = useProfiles();
  const [city, setCity] = useState(draft.cityId ?? '310000');
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);
  const sample = useMemo(() => {
    try { return candlesOf(chartBazi(profileToBirth(draft))).slice(0, 24); } catch { return []; }
  }, [draft]);

  return (
    <div className="home">
      <section className="hero gate">
        <Dipper />
        <div className="hero-seal" aria-hidden="true"><LogoMark size={34} /></div>
        <p className="eyebrow">历法 · 星盘 · 笔画</p>
        <h2 className="hero-title serif">揭象</h2>
        <p className="hero-sub">把出生时间排成可以核对的盘。</p>
        <p className="hero-dots">命理 · 占卜 · 签牌 · 堂务</p>
        <div className="gate-cards">
          <article>
            <b className="serif">推算留在这一页</b>
            <p>出生时间只用来起盘，结果写在你正在看的页面上。</p>
          </article>
          <article>
            <b className="serif">每一步都写得出处</b>
            <p>干支、宫位和卦象按成法推演，结论逐项说明依据。</p>
          </article>
        </div>
        <div className="gate-actions">
          <button className="btn gold" onClick={() => go('almanac')}>今日黄历</button>
          <button className="btn line" onClick={() => { markChartScroll(); go('bazi'); }}>八字排盘</button>
        </div>
        <button className="more-hint" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>
          向下滚动 · 看更多服务
        </button>
      </section>
      <div id="services">
        <form className="quick panel" onSubmit={(event) => event.preventDefault()}>
          <SolarWhen year={draft.year} month={draft.month} day={draft.day} hour={draft.hour} minute={draft.minute} onChange={patchDraft}>
            <label className="field">年<input type="number" value={draft.year} onChange={(e) => patchDraft({ year: Number(e.target.value) })} /></label>
            <label className="field">月<input type="number" min={1} max={12} value={draft.month} onChange={(e) => patchDraft({ month: Number(e.target.value) })} /></label>
            <label className="field">日<input type="number" min={1} max={31} value={draft.day} onChange={(e) => patchDraft({ day: Number(e.target.value) })} /></label>
            <label className="field">时<input type="number" min={0} max={23} value={draft.hour} onChange={(e) => patchDraft({ hour: Number(e.target.value) })} /></label>
          </SolarWhen>
          <label className="field">性别
            <select value={draft.gender} onChange={(e) => patchDraft({ gender: e.target.value as 'male' | 'female' })}>
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </label>
          <label className="field">城市
            <CityField cityId={city} onPick={(place) => {
              setCity(place?.id ?? '');
              patchDraft(place ? { cityId: place.id, longitude: place.longitude } : { cityId: null });
            }} />
          </label>
          <button className="btn" onClick={() => { markChartScroll(); go('bazi'); }}>排八字</button>
          <button className="btn line" onClick={() => { markChartScroll(); go('ziwei'); }}>排紫微</button>
        </form>
      <div className="frame home-extra">
        <section className="panel">
          <h2 className="serif">今日黄历</h2>
          <p className="serif lunar-line">{today.lunarText}</p>
          <p>{today.zhiXing} · {today.tianShenLuck}</p>
          <p>宜 {today.yi.slice(0, 4).join('、') || '—'}</p>
          <p>忌 {today.ji.slice(0, 4).join('、') || '—'}</p>
          <p className="note">冲 {today.chong}</p>
          <button className="btn line" onClick={() => go('almanac')}>打开黄历</button>
        </section>
        <section className="panel">
          <h2 className="serif">运势示例</h2>
          <p className="note">按当前命例的大运流年画出开收。红为收高，蓝为收低。</p>
          <svg viewBox="0 0 360 140" className="kline" aria-hidden="true">
            <line x1="12" y1="118" x2="348" y2="118" stroke="rgba(201,164,100,.45)" />
            {sample.map((row, index) => {
              const x = 18 + index * 14;
              const y = (n: number) => 112 - n;
              const up = row.close >= row.open;
              return (
                <g key={row.year}>
                  <line x1={x + 4} x2={x + 4} y1={y(row.high)} y2={y(row.low)} stroke="#c9a464" />
                  <rect x={x} y={y(Math.max(row.open, row.close))} width="8" height={Math.max(2, Math.abs(row.close - row.open))} fill={up ? 'var(--accent)' : 'var(--water)'} />
                </g>
              );
            })}
          </svg>
          <button className="btn line" onClick={() => go('kline')}>看每年理由</button>
        </section>
      </div>
      <nav className="group-tease" aria-label="四组">
        {GROUPS.map((group) => (
          <button key={group.id} onClick={() => go(`group-${group.slug}`)}>
            <NavGlyph id={group.items[0]?.id ?? 'bazi'} />
            <strong className="serif">{group.label}</strong>
            <span>{group.items.map((item) => item.label).join(' · ')}</span>
          </button>
        ))}
      </nav>
      </div>
    </div>
  );
}
