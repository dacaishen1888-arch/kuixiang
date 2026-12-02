import { NavGlyph } from '../components/NavGlyph.tsx';
import { groupBySlug, type GroupSlug, type PageId } from '../components/nav-data.ts';

export function GroupPage({ slug, go }: { slug: GroupSlug; go: (id: PageId) => void }) {
  const group = groupBySlug(slug);
  if (!group) return null;
  return (
    <div className="group-page">
      <p className="lede">从{group.label}进入下面这些盘。每张卡片写明它回答的问题。</p>
      <div className="entry-grid group-grid">
        {group.items.map((item) => (
          <button key={item.id} onClick={() => go(item.id)}>
            <NavGlyph id={item.id} size={64} />
            <strong className="serif">{item.label}</strong>
            <span>{item.blurb}</span>
            <span className="ask-label">适合问什么</span>
            <em>{item.answers}</em>
            <span className="enter-arrow" aria-hidden="true">进入 →</span>
          </button>
        ))}
      </div>
    </div>
  );
}
