import type { RouteId } from '../components/nav-data.ts';
import { SealMark } from '../components/SealMark.tsx';
import './xiangwei.css';

export function XiangweiPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <div className="pg-xiangwei">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>观象入微</b></div><div className="tt"><h1>观象入微</h1><SealMark char="微" /></div><div className="sub">以象窥微入观</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap"><section className="panel"><SealMark char="微" /><h2 className="hd">此境尚在构思中</h2><p>观象入微还没有铺开。先回到案头，把眼前这一卦看完。</p><div><button className="btn p" type="button" onClick={() => go('desk')}>返回揆象</button></div></section></main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
