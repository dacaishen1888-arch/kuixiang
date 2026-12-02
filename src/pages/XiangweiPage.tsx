import type { RouteId } from '../components/nav-data.ts';

export function XiangweiPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <section className="xiangwei">
      <div className="xiangwei-orb" aria-hidden="true">
        <i /><i /><i />
        <b className="serif">微</b>
      </div>
      <h2 className="serif">此境尚在构思中</h2>
      <p>观象入微还没有铺开。先回到案头，把眼前这一卦看完。</p>
      <button className="btn gold" type="button" onClick={() => go('desk')}>返回首页</button>
    </section>
  );
}
