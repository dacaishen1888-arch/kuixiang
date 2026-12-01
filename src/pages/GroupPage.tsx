import { NavGlyph } from '../components/NavGlyph.tsx';
import { groupBySlug, type GroupSlug, type PageId } from '../components/nav-data.ts';

export function GroupPage({ slug, go }: { slug: GroupSlug; go: (id: PageId) => void }) {
  const group = groupBySlug(slug);
  if (!group) return null;
  return (
    <div className="group-page">
      <p className="note">{group.label}里的项目都从这里进入。</p>
      <div className="entry-grid group-grid">
        {group.items.map((item) => (
          <button key={item.id} onClick={() => go(item.id)}>
            <NavGlyph id={item.id} />
            <strong className="serif">{item.label}</strong>
            <span>{item.blurb}</span>
            <em>{item.answers}</em>
          </button>
        ))}
      </div>
    </div>
  );
}
