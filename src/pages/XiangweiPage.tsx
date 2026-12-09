import type { RouteId } from '../components/nav-data.ts';

export function XiangweiPage({ go }: { go: (id: RouteId) => void }) {
  return (
    <section className="xiangwei">
      <span className="entry-seal serif" aria-hidden="true">微</span>
      <h2 className="serif">此境尚在构思中</h2>
      <p>观象入微还没有铺开。先回到案头，把眼前这一卦看完。</p>
      <button className="destiny-back" type="button" onClick={() => go('desk')}>← 返回揆象</button>
    </section>
  );
}
