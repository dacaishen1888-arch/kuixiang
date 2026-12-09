import { ShushuMark } from '../components/Icon.tsx';
import { GROUPS, SHUSHU_IDS, type PageId } from '../components/nav-data.ts';

const items = GROUPS.flatMap((group) => group.items).filter((item) =>
  (SHUSHU_IDS as readonly string[]).includes(item.id),
);

export function ShushuPage({ go }: { go: (id: PageId) => void }) {
  return (
    <div className="group-page">
      <p className="lede shu-lede">六门术数，点卡片进入。</p>
      <div className="shu-grid">
        {items.map((item) => (
          <button key={item.id} type="button" className="shu-card" onClick={() => go(item.id)}>
            <span className="entry-seal serif" aria-hidden="true">{item.label.slice(0, 1)}</span>
            <ShushuMark id={item.id} />
            <span className="shu-copy">
              <strong className="serif">{item.label}</strong>
              <span className="shu-blurb">{item.blurb}</span>
              <span className="shu-ask"><i>适合问</i><em>{item.answers}</em></span>
            </span>
            <span className="shu-enter">进入 →</span>
          </button>
        ))}
      </div>
    </div>
  );
}
