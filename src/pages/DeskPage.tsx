import { useMemo } from 'react';
import type { PageId } from '../components/Shell.tsx';
import { dayPage } from '../lib/almanac.ts';
import { chartBazi, pillarLine } from '../lib/bazi.ts';
import { profileToBirth } from '../lib/profile.ts';
import { useProfiles } from '../state.tsx';

const TOC: { id: PageId; idx: string; title: string; text: string }[] = [
  { id: 'bazi', idx: '壹', title: '八字', text: '四柱、藏干十神、纳音、大运流年' },
  { id: 'ziwei', idx: '贰', title: '紫微', text: '十二宫、庙旺、生年四化、大限流年' },
  { id: 'qimen', idx: '叁', title: '奇门', text: '时家转盘，值符值使与基础格局' },
  { id: 'fengshui', idx: '肆', title: '户型', text: '二十四山、八宅、命卦、流年飞星' },
  { id: 'almanac', idx: '伍', title: '黄历', text: '宜忌、冲煞、神煞方位与择日' },
  { id: 'naming', idx: '陆', title: '起名', text: '喜用、三才五格、音律打分' },
];

export function DeskPage({ go }: { go: (id: PageId) => void }) {
  const { draft } = useProfiles();
  const today = useMemo(() => {
    const now = new Date();
    return dayPage(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }, []);
  const pillars = useMemo(() => {
    try {
      return pillarLine(chartBazi(profileToBirth(draft)));
    } catch {
      return '';
    }
  }, [draft]);

  return (
    <div className="desk">
      <section className="slip">
        <div className="slip-head">
          <div>
            <div className="tag">今日日课</div>
            <h2 className="serif">
              <span className="date-y">{today.year}</span>
              <span className="date-md">{today.month}月{today.day}日</span>
            </h2>
            <div className="lunar serif">{today.lunarText}</div>
            <div className="note" style={{ color: '#6d6256' }}>星期{today.week} · {today.yearGz}年 {today.monthGz}月 {today.dayGz}日</div>
          </div>
          <div className="seal serif">{today.dayGz}</div>
        </div>
        <div className="cols">
          <div>
            <div className="tag">宜</div>
            <div className="chips">{today.yi.slice(0, 8).map((item) => <span className="chip" key={item}>{item}</span>)}</div>
          </div>
          <div>
            <div className="tag">忌</div>
            <div className="chips">{today.ji.slice(0, 8).map((item) => <span className="chip bad" key={item}>{item}</span>)}</div>
          </div>
        </div>
        <div className="meta-row">
          <span>冲 {today.chong}</span>
          <span>煞 {today.sha}</span>
          <span>财神 {today.cai}</span>
          <span>喜神 {today.xi}</span>
          <span>福神 {today.fu}</span>
          {today.jieqi && <span>节气 {today.jieqi}</span>}
        </div>
        <div style={{ marginTop: 16 }}>
          <button className="btn" onClick={() => go('almanac')}>打开黄历</button>
        </div>
      </section>
      <section>
        <h2 className="hero-name serif">揆象</h2>
        <p className="lede">
          本地排盘工作台。历法、干支、星盘和笔画都在这台电脑上算完，不联网，不建账户，也不替你下断语。
          {pillars && <> 当前命主「{draft.name}」四柱 {pillars}。</>}
        </p>
        <ol className="toc">
          {TOC.map((item) => (
            <li key={item.id}>
              <button onClick={() => go(item.id)}>
                <span className="idx serif">{item.idx}</span>
                <span>
                  <strong className="serif">{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                <span className="muted">进入</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="conventions">
          年柱以立春交接，月柱以节交接。夜子时默认日柱仍属当天，时柱按次日日干。紫微以农历安星。奇门用时家转盘、拆补定局，中宫寄坤。八宅以坐山起卦。三才五格用康熙笔画，简体按对应繁体计。
        </p>
      </section>
    </div>
  );
}
