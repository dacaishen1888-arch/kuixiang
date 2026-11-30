import { useMemo, useState } from 'react';
import { LogoMark } from '../components/Logo.tsx';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type PageId } from '../components/nav-data.ts';
import { dayPage } from '../lib/almanac.ts';
import { chartBazi } from '../lib/bazi.ts';
import { CITIES } from '../lib/cities.ts';
import { candlesOf } from '../lib/kline.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';
import { markChartScroll } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

export function DeskPage({ go }: { go: (id: PageId) => void }) {
  const { draft, patchDraft } = useProfiles();
  const [city, setCity] = useState(draft.cityId ?? 'shanghai');
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);
  const sample = useMemo(() => {
    try { return candlesOf(chartBazi(profileToBirth(draft))).slice(0, 24); } catch { return []; }
  }, [draft]);

  return (
    <div className="home">
      <section className="hero">
        <div className="motes" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${8 + (i * 67) % 84}%`, animationDelay: `${-(i % 9) * 0.7}s` }} />)}
        </div>
        <div className="hero-mark" aria-hidden="true"><LogoMark size={148} spin /></div>
        <p className="eyebrow">浏览器内推算 · 数据不上传</p>
        <h2 className="hero-title serif">揆象</h2>
        <p className="hero-sub">历法、星盘与笔画，都在浏览器里完成。</p>
        <p className="hero-line">命理 · 占卜 · 签牌 · 堂务</p>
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
            <select value={city} onChange={(e) => {
              const id = e.target.value;
              setCity(id);
              const found = CITIES.find((item) => item.id === id);
              patchDraft({ cityId: id, longitude: found?.longitude ?? draft.longitude });
            }}>
              {CITIES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button className="btn" onClick={() => { markChartScroll(); go('bazi'); }}>排八字</button>
          <button className="btn line" onClick={() => { markChartScroll(); go('ziwei'); }}>排紫微</button>
        </form>
      </section>
      <div className="frame home-extra">
        <section className="panel">
          <h2 className="serif">今日</h2>
          <p>{today.lunarText}</p>
          <p>宜 {today.yi.slice(0, 4).join('、') || '—'}</p>
          <p>忌 {today.ji.slice(0, 4).join('、') || '—'}</p>
          <button className="btn line" onClick={() => go('almanac')}>打开黄历</button>
        </section>
        <section className="panel">
          <h2 className="serif">运势示例</h2>
          <svg viewBox="0 0 360 120" className="kline" aria-hidden="true">
            {sample.map((row, index) => {
              const x = 16 + index * 14;
              const y = (n: number) => 100 - n;
              const up = row.close >= row.open;
              return <rect key={row.year} x={x} y={y(Math.max(row.open, row.close))} width="8" height={Math.max(2, Math.abs(row.close - row.open))} fill={up ? '#c45c48' : '#8ea8a4'} />;
            })}
          </svg>
          <button className="btn line" onClick={() => go('kline')}>看每年理由</button>
        </section>
      </div>
      <div className="frame mobile-tools">
        {GROUPS.flatMap((group) => group.items).map((item) => (
          <button key={item.id} onClick={() => go(item.id)}>
            <NavGlyph id={item.id} />
            <strong className="serif">{item.label}</strong>
            <span>{item.blurb}</span>
          </button>
        ))}
      </div>
      <div className="frame home-groups">
        {GROUPS.map((group) => (
          <section key={group.id} className="panel">
            <h2 className="serif">{group.label}</h2>
            <div className="entry-grid">
              {group.items.map((item) => (
                <button key={item.id} onClick={() => go(item.id)}>
                  <NavGlyph id={item.id} />
                  <strong className="serif">{item.label}</strong>
                  <span>{item.blurb}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        <footer className="note">命例只存在你的浏览器里。盘面、解读与化解都在页内完成。</footer>
      </div>
    </div>
  );
}
