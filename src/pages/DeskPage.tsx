import { LogoMark } from '../components/Logo.tsx';
import type { PageId } from '../components/Shell.tsx';
import { useProfiles } from '../state.tsx';
import { pillarLine, chartBazi } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useMemo } from 'react';

const CARDS: { id: PageId; mark: string; title: string; text: string }[] = [
  { id: 'bazi', mark: '柱', title: '八字', text: '四柱、十神、藏干、纳音、神煞、大运流年' },
  { id: 'ziwei', mark: '垣', title: '紫微', text: '十二宫、亮度、四化、大限与三方四正' },
  { id: 'qimen', mark: '门', title: '奇门', text: '时家转盘，值符值使与吉凶格' },
  { id: 'lots', mark: '签', title: '灵签', text: '摇一支或按号查阅，诗与分项都在页内' },
  { id: 'dreams', mark: '梦', title: '解梦', text: '按物象检索，多个词合并查看' },
  { id: 'naming', mark: '名', title: '起名', text: '喜用、五格、笔画，可收藏对比' },
  { id: 'match', mark: '合', title: '合婚', text: '两组成八字，看合冲与五行' },
  { id: 'almanac', mark: '历', title: '黄历', text: '宜忌、彭祖、神煞，并按事项择日' },
  { id: 'fengshui', mark: '宅', title: '户型', text: '二十四山、八宅、命卦与九宫' },
  { id: 'liuyao', mark: '爻', title: '六爻', text: '铜钱或时辰起卦，世应纳甲六亲' },
  { id: 'tarot', mark: '牌', title: '塔罗', text: '单张、三张或十字，正逆位当场可见' },
  { id: 'zodiac', mark: '宿', title: '星座', text: '按生日看太阳星座与元素' },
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
          {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${8 + (i * 67) % 84}%`, animationDelay: `${-(i % 9) * 0.7}s` }} />)}
        </div>
        <div className="hero-mark" aria-hidden="true"><LogoMark size={148} spin /></div>
        <p className="eyebrow">浏览器内推算 · 数据不上传</p>
        <h2 className="hero-title serif">揆象</h2>
        <p className="hero-sub">历法、星盘与笔画，都在浏览器里完成。</p>
        <p className="hero-line">八字 · 紫微 · 奇门 · 灵签 · 解梦 · 起名 · 合婚 · 黄历 · 户型 · 六爻 · 塔罗 · 星座</p>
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
      <div className="frame">
        <section className="entry-grid">
          {CARDS.map((item) => (
            <button key={item.id} onClick={() => go(item.id)}>
              <i className="entry-icon serif">{item.mark}</i>
              <strong className="serif">{item.title}</strong>
              <span>{item.text}</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
