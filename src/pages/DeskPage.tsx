import { LogoMark } from '../components/Logo.tsx';
import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, type PageId } from '../components/nav-data.ts';
import { useProfiles } from '../state.tsx';
import { pillarLine, chartBazi } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useMemo } from 'react';

export function DeskPage({ go }: { go: (id: PageId) => void }) {
  const { draft } = useProfiles();
  const pillars = useMemo(() => {
    try {
      return pillarLine(chartBazi(profileToBirth(draft)));
    } catch {
      return '';
    }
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
        <div className="hero-cards">
          <article>
            <b className="serif">盘面可核对</b>
            <p>年柱立春、月柱节气、夜子时可选。分数和神煞都写明出处，不下断语。</p>
          </article>
          <article>
            <b className="serif">命例只在浏览器</b>
            <p>{pillars ? `当前「${draft.name}」四柱 ${pillars}。` : ''}命例只存在你的浏览器里。可导出命例档案，也可把盘面存成图片。</p>
          </article>
        </div>
        <div className="hero-actions">
          <button className="btn" onClick={() => go('bazi')}>开始排盘</button>
          <button className="btn line" onClick={() => go('almanac')}>今日择吉</button>
        </div>
        <p className="scroll-hint">向下滚动</p>
      </section>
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
