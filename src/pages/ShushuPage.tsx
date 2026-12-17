import { ShushuMark } from '../components/Icon.tsx';
import { SealMark } from '../components/SealMark.tsx';
import { GROUPS, SHUSHU_IDS, type PageId } from '../components/nav-data.ts';
import './shushu.css';

const items = GROUPS.flatMap((group) => group.items).filter((item) =>
  (SHUSHU_IDS as readonly string[]).includes(item.id),
);

export function ShushuPage({ go }: { go: (id: PageId) => void }) {
  return (
    <div className="pg-shushu">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>术数</b></div><div className="tt"><h1>术数</h1><SealMark char="术" /></div><div className="sub">六门术数，点卡片进入。</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap"><div className="g3">{items.map((item) => <button key={item.id} type="button" className="panel" style={{ textAlign: 'left', color: 'inherit', cursor: 'pointer' }} onClick={() => go(item.id)}><div style={{ display: 'flex', alignItems: 'center', gap: 16 }}><SealMark char={item.label.slice(0, 1)} /><ShushuMark id={item.id} /><h2 className="serif hd">{item.label}</h2></div><p className="note">{item.blurb}</p><div className="card-s"><span className="muted">适合问</span><p>{item.answers}</p></div><div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><span className="btn p sm">进入 →</span></div></button>)}</div></main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
