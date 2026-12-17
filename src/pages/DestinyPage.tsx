import type { RouteId } from '../components/nav-data.ts';
import { SealMark } from '../components/SealMark.tsx';
import './destiny.css';

export function DestinyPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="pg-destiny">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>窥探命运</b></div><div className="tt"><h1>窥探命运</h1><SealMark char="命" /></div><div className="sub">关于命运的另一种视角</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap"><section className="panel"><SealMark char="命" /><h2 className="hd">窥探命运</h2><p>此项尚在酝酿中</p><button className="btn p" type="button" onClick={() => go('desk')}>返回揆象</button></section></main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
