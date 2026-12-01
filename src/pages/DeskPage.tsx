import { useEffect, useRef } from 'react';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type RouteId } from '../components/nav-data.ts';
import { sayingFor } from '../lib/daily.ts';
import { Dipper } from '../components/Dipper.tsx';
import { LogoMark } from '../components/Logo.tsx';
import { markChartScroll } from '../lib/viewport.ts';

function openCases() {
  window.dispatchEvent(new Event('kuixiang-open-cases'));
}

export function DeskPage({ go }: { go: (id: RouteId) => void }) {
  const saying = sayingFor(new Date());
  const homeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = homeRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll('.reveal')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach((item) => item.classList.add('is-in'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="home" ref={homeRef}>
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

      <div id="services" className="clusters">
        <header className="section-head reveal">
          <h2 className="serif">四组盘</h2>
          <p>命理、占卜、签牌、堂务分开排。黄历在堂务里，奇门、紫微、梅花和大六壬都还在各自那一组。</p>
        </header>
        {GROUPS.map((group) => (
          <section key={group.id} className="reveal cluster">
            <header className="cluster-head">
              <h2 className="serif">{group.label}</h2>
              <button type="button" className="cluster-more" onClick={() => go(`group-${group.slug}`)}>看这一组</button>
            </header>
            <nav className="service-grid" aria-label={group.label}>
              {group.items.map((item) => (
                <button key={item.id} type="button" onClick={() => { markChartScroll(); go(item.id); }}>
                  <NavGlyph id={item.id} />
                  <strong className="serif">{item.label}</strong>
                  <span>{item.blurb}</span>
                </button>
              ))}
            </nav>
          </section>
        ))}
      </div>

      <section className="daily reveal" aria-label="每日一悟">
        <p className="eyebrow">每日一悟 · {saying.source}</p>
        <p className="serif daily-line">{saying.line}</p>
        <p>{saying.gloss}</p>
      </section>

      <section className="entry-row reveal" aria-label="献案与引介">
        <article>
          <h2 className="serif">献案</h2>
          <p>把一句祝愿写在案上，按花掉的象筹排列。名字会打码，不寄出物品。</p>
          <button className="btn" type="button" onClick={() => go('offering')}>看献案</button>
        </article>
        <article>
          <h2 className="serif">引介</h2>
          <p>引介码在账户里。朋友完成注册后，双方象筹按规则入账，不能提现，也不能转让。</p>
          <button className="btn line" type="button" onClick={() => go('invite')}>查看引介</button>
        </article>
      </section>

      <section className="entry-row reveal" aria-label="账户与静心">
        <article>
          <h2 className="serif">象筹</h2>
          <p>排盘不需要账户。象筹可以抵扣事项。充值要等支付通知到账，页面不会先写成已支付。</p>
          <button className="btn" type="button" onClick={() => go('account')}>登录或注册</button>
        </article>
        <article>
          <h2 className="serif">静心</h2>
          <p>坐下来，跟着圆圈呼吸。一到十分钟，钟声可以关掉。</p>
          <button className="btn gold" type="button" onClick={() => go('quiet')}>进入静心</button>
        </article>
      </section>

      <section className="entry-row reveal" aria-label="命例与祈福">
        <article>
          <h2 className="serif">命例</h2>
          <p>同一份出生时间给各页共用，只留在这台浏览器里，可以导出带走。</p>
          <button className="btn line" type="button" onClick={openCases}>打开命例</button>
        </article>
        <article>
          <h2 className="serif">为家人祈福</h2>
          <p>写一句心愿。灯只留在这台浏览器里，不上传。未支付不会点亮。</p>
          <button className="btn line" type="button" onClick={() => go('lantern')}>去点一盏灯</button>
        </article>
      </section>

      <section className="why reveal" aria-label="为何选择揆象">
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
      <p className="closing serif reveal">看完可以先合上。不必立刻做决定。</p>
    </div>
  );
}
