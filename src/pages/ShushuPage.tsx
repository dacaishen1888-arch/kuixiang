import { NavGlyph } from '../components/NavGlyph.tsx';
import { GROUPS, SHUSHU_IDS, type PageId } from '../components/nav-data.ts';

const items = GROUPS.flatMap((group) => group.items).filter((item) =>
  (SHUSHU_IDS as readonly string[]).includes(item.id),
);

export function ShushuPage({ go }: { go: (id: PageId) => void }) {
  return (
    <div className="group-page">
      <p className="lede">紫微、奇门、梅花、六爻、大六壬、小六壬。点卡片进入，没有浮层。</p>
      <div className="entry-grid group-grid">
        {items.map((item) => (
          <button key={item.id} type="button" onClick={() => go(item.id)}>
            <NavGlyph id={item.id} size={64} />
            <strong className="serif">{item.label}</strong>
            <span>{item.blurb}</span>
            <em>{item.answers}</em>
          </button>
        ))}
      </div>
    </div>
  );
}
