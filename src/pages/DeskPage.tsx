import { useEffect, useMemo } from 'react';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { type PageId, type RouteId } from '../components/nav-data.ts';
import { sayingFor } from '../lib/daily.ts';
import { LogoMark } from '../components/Logo.tsx';
import { SceneSlot } from '../components/PageScene.tsx';
import { markChartScroll } from '../lib/viewport.ts';
import './home.css';

const HOME_CARDS: Array<{ id: PageId; tag: string; title: string; line: string }> = [
  { id: 'lantern', tag: '祈福', title: '为家人点一盏', line: '写下给谁、点多久。未支付的灯不会亮。' },
  { id: 'lots', tag: '灵签', title: '摇一支签', line: '签诗在页上，不把所问的事送出去。' },
  { id: 'bazi', tag: '八字', title: '四柱可以核对', line: '强弱、格局和流年写明依据。' },
  { id: 'dreams', tag: '解梦', title: '把梦记下来', line: '按物象检索传统说法，当作备忘。' },
  { id: 'palm', tag: '相术', title: '手相与面相', line: '没有接通图像接口时，页面会如实说明。' },
  { id: 'naming', tag: '起名', title: '笔画与喜用', line: '康熙笔画可逐项核对，不是断语。' },
  { id: 'ziwei', tag: '生辰', title: '紫微十二宫', line: '按农历安星，夜子时可以自选。' },
  { id: 'match', tag: '姻缘', title: '两个人对照', line: '同一套八字看五行与年支。' },
  { id: 'liuyao', tag: '占卜', title: '三钱六爻', line: '世应六亲在盘上，宜进还是宜等。' },
  { id: 'tarot', tag: '塔罗', title: '当页抽牌', line: '随机只用于这一次牌阵。' },
  { id: 'astro', tag: '星座', title: '行星落在哪一宫', line: '黄经来自天文库，宫位是简化的。' },
  { id: 'fengshui', tag: '风水', title: '坐向八宅', line: '先看坐山，再谈方位。' },
  { id: 'qimen', tag: '奇门', title: '时家转盘', line: '拆补定局，中宫寄坤，不是阴盘。' },
  { id: 'meihua', tag: '梅花', title: '体用谁占上风', line: '时间、数字或一字都可以起。' },
];

const STEPS = [
  ['写下时间', '公历或农历都行。23 点到 24 点可以选日柱算当天或次日。'],
  ['选出生地', '搜城市、拼音或首字母。选中后带上经纬度，也可以手填经度。'],
  ['看盘面', '四柱、宫位或卦象先摆出来，再读旁边的说明。'],
  ['核对依据', '每一项写了怎么来的。和别的站不一样时，先看口径。'],
  ['自己留档', '命例存在这台浏览器。需要带走时，再导出档案。'],
];

export function DeskPage({ go }: { go: (id: RouteId) => void }) {
  const saying = useMemo(() => sayingFor(new Date()), []);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = [...document.querySelectorAll('.reveal')];
    if (reduce) return;
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in-view');
        watcher.unobserve(entry.target);
      }
    }, { threshold: 0.16 });
    for (const node of nodes) {
      if (node.getBoundingClientRect().top < window.innerHeight * 0.92) continue;
      node.classList.add('await-reveal');
      watcher.observe(node);
    }
    return () => watcher.disconnect();
  }, []);

  return (
    <div className="home">
      <section className="hero gate">
        <SceneSlot id="desk" />
        <div className="hero-seal" aria-hidden="true"><LogoMark size={88} /></div>
        <p className="eyebrow">历法 · 星盘 · 笔画</p>
        <h2 className="hero-title serif">揆象</h2>
        <p className="hero-sub">把出生时间排成可以核对的盘。</p>
        <p className="hero-dots">祈福 · 灵签 · 八字 · 术数</p>
        <button type="button" className="dongzhi-note serif" onClick={() => go('lots')} aria-label="冬至抽一签，问问来年运势">
          冬至·一阳来复，阴极阳生，宜静养、宜团圆，忌熬夜伤神。今日可抽一签，问问来年运势。
        </button>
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
            <svg className="cta-icon lantern-icon" viewBox="0 0 20 28" aria-hidden="true">
              <circle cx="10" cy="1.8" r="1.35" fill="none" stroke="#e7c98a" strokeWidth="1.2" />
              <path d="M10 3.2V5" stroke="#e7c98a" strokeWidth="1.2" />
              <path d="M3.6 5.2h12.8l-1.7 2.6H5.3z" fill="#e7c98a" />
              <ellipse cx="10" cy="13.4" rx="4.6" ry="5" fill="#ffd27a" />
              <path d="M6.1 7.8h7.8c.8 1.7 1.4 3.6 1.4 5.5 0 2.5-1.9 4.3-5.3 4.3s-5.3-1.8-5.3-4.3c0-1.9.6-3.8 1.4-5.5z" fill="#c0392b" />
              <path d="M4 17.4h12l1.1 1.7H2.9z" fill="#e7c98a" />
              <path d="M6.2 19.2v5.4M10 19.2v6.4M13.8 19.2v5.4" fill="none" stroke="#e7c98a" strokeWidth="1.15" strokeLinecap="round" />
              <circle cx="6.2" cy="25" r="1.05" fill="#e7c98a" />
              <circle cx="10" cy="26" r="1.05" fill="#e7c98a" />
              <circle cx="13.8" cy="25" r="1.05" fill="#e7c98a" />
            </svg>
            为家人祈福
          </button>
          <button className="btn line" onClick={() => { markChartScroll(); go('bazi'); }}>八字精批</button>
        </div>
        <button className="more-hint" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}>
          向下滚动 · 看更多服务
        </button>
      </section>
      <div id="services" className="reveal">
        <header className="section-head">
          <h2 className="serif">常用</h2>
          <p>先从这四件开始。点进去就是那一页。</p>
        </header>
        <nav className="service-grid is-featured" aria-label="常用">
          {HOME_CARDS.slice(0, 4).map((item) => (
            <button key={item.id} type="button" onClick={() => { markChartScroll(); go(item.id); }}>
              <em>{item.tag}</em>
              <NavGlyph id={item.id} size={64} />
              <strong className="serif">{item.title}</strong>
              <span>{item.line}</span>
            </button>
          ))}
        </nav>
        <header className="section-head">
          <h2 className="serif">其余服务</h2>
          <p>每张卡只做一件事。计算仍在这台浏览器里。</p>
        </header>
        <nav className="service-grid is-rest" aria-label="其余服务">
          {HOME_CARDS.slice(4).map((item) => (
            <button key={item.id} type="button" onClick={() => { markChartScroll(); go(item.id); }}>
              <em>{item.tag}</em>
              <NavGlyph id={item.id} size={64} />
              <strong className="serif">{item.title}</strong>
              <span>{item.line}</span>
            </button>
          ))}
        </nav>
      </div>
      <section className="daily daily-scene reveal" aria-label="每日一悟">
        <svg className="daily-art" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="78" cy="42" r="18" fill="none" stroke="#e3c98d" strokeWidth="1.2" />
          <path d="M16 88c18-22 34-22 48-6 10 12 28 10 40-8" fill="none" stroke="rgba(227,201,141,0.7)" />
        </svg>
        <div>
          <p className="eyebrow">每日一悟 · {saying.source}</p>
          <p className="serif daily-line">{saying.line}</p>
          <p>{saying.gloss}</p>
        </div>
      </section>
      <section className="steps" aria-label="使用步骤">
        <h2 className="serif">五步看完</h2>
        <ol>
          {STEPS.map(([title, line]) => (
            <li key={title}>
              <b className="serif">{title}</b>
              <p>{line}</p>
            </li>
          ))}
        </ol>
      </section>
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
