import { QuietBand } from '../components/QuietBand.tsx';
import type { RouteId } from '../components/nav-data.ts';

export function QuietPage() {
  return (
    <div className="quiet-page">
      <p className="note">坐一会儿。计时结束会有一声轻响，可以关掉。</p>
      <QuietBand />
    </div>
  );
}

export function DestinyPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="destiny">
      <button className="destiny-back" type="button" onClick={() => go('desk')}>← 返回揆象</button>
      <div className="destiny-ring" aria-hidden="true" />
      <b className="serif destiny-char">窥</b>
      <h2 className="serif">窥探命运</h2>
      <p>此项尚在酝酿中。圆环先转着，内容还没写完。</p>
    </div>
  );
}
