import type { RouteId } from '../components/nav-data.ts';

export function DestinyPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="destiny-page">
      <button className="destiny-back" type="button" onClick={() => go('desk')}>← 返回揆象</button>
      <div className="destiny-stage">
        <div className="destiny-rings" aria-hidden="true">
          <i className="ring ring-a"><b /></i>
          <i className="ring ring-b"><b /><b className="alt" /></i>
          <i className="ring ring-c"><b /></i>
          <i className="ring ring-d" />
        </div>
        <b className="serif destiny-char">命</b>
        <h2 className="serif destiny-title">窥探命运</h2>
        <p className="destiny-sub">此项尚在酝酿中</p>
      </div>
    </div>
  );
}
