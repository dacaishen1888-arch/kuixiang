import { useMemo } from 'react';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type PageId, type RouteId } from '../components/nav-data.ts';
import { sayingFor } from '../lib/daily.ts';
import { Dipper } from '../components/Dipper.tsx';
import { LogoMark } from '../components/Logo.tsx';
import { markChartScroll } from '../lib/viewport.ts';

const SERVICE_ORDER: PageId[] = [
  'almanac', 'bazi', 'ziwei', 'qimen', 'liuyao', 'lots', 'meihua', 'tarot', 'astro',
  'dreams', 'match', 'naming', 'fengshui', 'liuren', 'xiaoliuren', 'lenormand', 'zheri', 'kline', 'lantern', 'quiet',
];

export function DeskPage({ go }: { go: (id: RouteId) => void }) {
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
          <button className="btn gold" onClick={() => go('lantern')}>
            <svg className="cta-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.2v1.6M5.2 2.8h5.6M6.2 2.8c0 3.4-1.3 5.4-1.3 7.4a3.1 3.1 0 0 0 6.2 0c0-2-1.3-4-1.3-7.4M8 13.6v1.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            为家人祈福
          </button>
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
      <section className="entry-row home-side" aria-label="献案与象筹">
        <article>
          <h2 className="serif">献案</h2>
          <p>把一句祝愿写在案上，按花掉的象筹排列。名字会打码，不寄出物品。</p>
          <button className="btn" type="button" onClick={() => go('offering')}>看献案</button>
        </article>
        <article>
          <h2 className="serif">象筹</h2>
          <p>排盘不需要账户。象筹可以抵扣事项，充值要等支付通知到账，不能提现。</p>
          <button className="btn line" type="button" onClick={() => go('account')}>登录或注册</button>
        </article>
      </section>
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
      <section className="entry-row" aria-label="静心与祈福">
        <article>
          <h2 className="serif">给自己留一段安静时间</h2>
          <p>坐下来，跟着圆圈呼吸。一到十分钟，钟声可以关掉。</p>
          <button className="btn gold" type="button" onClick={() => go('quiet')}>进入静心</button>
        </article>
        <article>
          <h2 className="serif">为家人祈福</h2>
          <p>写一句心愿。灯只留在这台浏览器里，不上传。</p>
          <button className="btn line" type="button" onClick={() => go('lantern')}>去点一盏灯</button>
        </article>
      </section>
      <p className="closing serif">看完可以先合上。不必立刻做决定。</p>
    </div>
  );
}
