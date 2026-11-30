import type { PageId } from '../components/Shell.tsx';
import { useProfiles } from '../state.tsx';
import { pillarLine, chartBazi } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useMemo } from 'react';

const CARDS: { id: PageId; title: string; text: string }[] = [
  { id: 'bazi', title: '八字', text: '四柱、十神、藏干、纳音、神煞、大运流年' },
  { id: 'ziwei', title: '紫微', text: '十二宫、亮度、四化、大限与三方四正' },
  { id: 'qimen', title: '奇门', text: '时家转盘，值符值使与吉凶格' },
  { id: 'fengshui', title: '户型', text: '二十四山、八宅、命卦与九宫' },
  { id: 'almanac', title: '黄历', text: '宜忌、彭祖、神煞，并按事项择日' },
  { id: 'naming', title: '起名', text: '喜用、五格、笔画，可收藏对比' },
];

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
          {Array.from({ length: 18 }, (_, i) => <i key={i} />)}
        </div>
        <div className="hero-mark" aria-hidden="true"><span /></div>
        <p className="eyebrow">本地推算 · 不联网</p>
        <h2 className="hero-title serif">揆象</h2>
        <p className="hero-sub">把历法、星盘和笔画留在这台电脑上。</p>
        <p className="hero-line">八字 · 紫微 · 奇门 · 户型 · 黄历 · 起名</p>
        <div className="hero-cards">
          <article>
            <b className="serif">盘面可核对</b>
            <p>年柱立春、月柱节气、夜子时可选。分数和神煞都写明出处，不下断语。</p>
          </article>
          <article>
            <b className="serif">命例不出门</b>
            <p>{pillars ? `当前「${draft.name}」四柱 ${pillars}。` : '出生资料只写在本机。'} 可导出 JSON，也可把盘面存成图片。</p>
          </article>
        </div>
        <div className="hero-actions">
          <button className="btn" onClick={() => go('bazi')}>开始排盘</button>
          <button className="btn line" onClick={() => go('almanac')}>今日择吉</button>
        </div>
        <p className="scroll-hint">向下滚动</p>
      </section>
      <section className="entry-grid">
        {CARDS.map((item) => (
          <button key={item.id} onClick={() => go(item.id)}>
            <strong className="serif">{item.title}</strong>
            <span>{item.text}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
