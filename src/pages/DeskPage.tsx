import { useMemo, useState } from 'react';
import { QuietBand } from '../components/QuietBand.tsx';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type PageId, type RouteId } from '../components/nav-data.ts';
import { sayingFor } from '../lib/daily.ts';
import { Dipper } from '../components/Dipper.tsx';
import { LogoMark } from '../components/Logo.tsx';
import { CityField } from '../components/CityField.tsx';
import { useProfiles } from '../state.tsx';
import { markChartScroll } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

const SERVICE_ORDER: PageId[] = [
  'almanac', 'bazi', 'ziwei', 'qimen', 'liuyao', 'lots', 'meihua', 'tarot', 'astro',
  'dreams', 'match', 'naming', 'fengshui', 'liuren', 'xiaoliuren', 'lenormand', 'zheri', 'kline', 'lantern',
];

export function DeskPage({ go }: { go: (id: RouteId) => void }) {
  const { draft, patchDraft } = useProfiles();
  const [city, setCity] = useState(draft.cityId ?? '310000');
  const saying = useMemo(() => sayingFor(new Date()), []);
  const services = useMemo(() => {
    const items = GROUPS.flatMap((group) => group.items);
    return SERVICE_ORDER.flatMap((id) => {
      const item = items.find((entry) => entry.id === id);
      return item ? [item] : [];
    });
  }, []);

  return (
    <div className="home">
      <section className="hero gate">
        <Dipper />
        <div className="hero-seal" aria-hidden="true"><LogoMark size={34} /></div>
        <p className="eyebrow">历法 · 星盘 · 笔画</p>
        <h2 className="hero-title serif">揆象</h2>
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
      <section className="daily" aria-label="每日一悟">
        <p className="eyebrow">每日一悟 · {saying.source}</p>
        <p className="serif daily-line">{saying.line}</p>
        <p>{saying.gloss}</p>
      </section>
      <div id="services">
        <header className="section-head">
          <h2 className="serif">可以做的事</h2>
          <p>黄历放在第一格。其余按命理、占卜、签牌和堂务排开，点进去就是那一盘。</p>
        </header>
        <nav className="service-grid" aria-label="服务">
          {services.map((item) => (
            <button key={item.id} type="button" onClick={() => { markChartScroll(); go(item.id); }}>
              <NavGlyph id={item.id} />
              <strong className="serif">{item.label}</strong>
              <span>{item.blurb}</span>
            </button>
          ))}
        </nav>
      </div>
      <section className="why" aria-label="为何选择揆象">
        <h2 className="serif">为何选择揆象</h2>
        <div className="why-grid">
          <article>
            <b className="serif">算法有依据</b>
            <p>干支、节气和星盘用公开的历法与天文库，在这台浏览器里现算。</p>
          </article>
          <article>
            <b className="serif">每项有解释</b>
            <p>格局、宫位和卦象旁边写了这一步怎么来，方便你自己复算。</p>
          </article>
          <article>
            <b className="serif">判断有边界</b>
            <p>结果只供文化参考。算法做了简化，不必另买法器。</p>
          </article>
        </div>
      </section>
      <QuietBand />
      <p className="closing serif">看完可以先合上。不必立刻做决定。</p>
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
    </div>
  );
}
