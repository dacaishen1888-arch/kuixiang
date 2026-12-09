import type { RouteId } from '../components/nav-data.ts';

export function DestinyPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="destiny-page">
      <span className="entry-seal serif" aria-hidden="true">命</span>
      <h2 className="serif destiny-title">窥探命运</h2>
      <p className="destiny-sub">此项尚在酝酿中</p>
      <button className="destiny-back" type="button" onClick={() => go('desk')}>← 返回揆象</button>
    </div>
  );
}
