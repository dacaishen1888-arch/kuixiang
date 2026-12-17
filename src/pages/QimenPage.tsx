import { useMemo, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { resolveMoment } from '../lib/birth.ts';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { chartQimen, QIMEN_GRID, type CivilTime } from '../lib/qimen.ts';
import { QIMEN_TOPICS, readQimen, type QimenTopic } from '../lib/read-qimen.ts';
import { readingText } from '../lib/reading.ts';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { useProfiles } from '../state.tsx';
import { scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';
import './qimen.css';

function nowTime(): CivilTime {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours(), minute: now.getMinutes() };
}

export function QimenPage() {
  const { draft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState<CivilTime>(nowTime);
  const [topic, setTopic] = useState<QimenTopic>('ask');
  const chart = useMemo(() => {
    try {
      return { data: chartQimen(time), error: '' };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : '起局失败' };
    }
  }, [time]);
  const data = chart.data;
  const byPalace = new Map(data?.palaces.map((palace) => [palace.palace, palace]));

  function set<K extends keyof CivilTime>(key: K, value: number) {
    setTime((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div className="pg-qimen">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>奇门</b></div><div className="tt"><h1>奇门</h1><SealMark char="门" /></div><div className="sub">看这个时辰该朝哪一方</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel"><div className="ptitle"><h2>起局时刻</h2></div><SolarWhen year={time.year} month={time.month} day={time.day} hour={time.hour} minute={time.minute} onChange={(patch) => setTime((prev) => ({ ...prev, ...patch }))}><div className="frow"><label className="f">年<input className="in" type="number" value={time.year} onChange={(e) => set('year', Number(e.target.value))} /></label><label className="f">月<input className="in" type="number" value={time.month} onChange={(e) => set('month', Number(e.target.value))} /></label><label className="f">日<input className="in" type="number" value={time.day} onChange={(e) => set('day', Number(e.target.value))} /></label><label className="f">时<input className="in" type="number" value={time.hour} onChange={(e) => set('hour', Number(e.target.value))} /></label><label className="f">分<input className="in" type="number" value={time.minute} onChange={(e) => set('minute', Number(e.target.value))} /></label><button className="btn g" type="button" onClick={() => { setTime(nowTime()); scrollToResult(); }}>用现在</button></div></SolarWhen><p className="note">本局用北京时间转盘、拆补定局，中宫寄坤。时刻依出生资料排盘。</p><div className="tools"><button type="button" className="btn p" onClick={scrollToResult}>查看盘面</button><button className="btn g" type="button" onClick={() => { const moment = resolveMoment(profileToBirth(draft)); setTime(moment.used); scrollToResult(); }}>用命主时刻</button></div></section>
        {chart.error && <div className="panel">{chart.error}</div>}
        {data && <><section className="panel" id="result"><div className="ptitle"><h2>{data.label}</h2><ResultActions text={`揆象奇门 ${data.label}\n${data.dayGanZhi}日 ${data.hourGanZhi}时\n值符${data.zhiFu} 值使${data.zhiShi}\n${data.patterns.map((item) => `${item.luck}${item.name}`).join(' ')}\n\n${readingText(readQimen(data, topic))}`} onExport={() => ref.current && void exportNode(ref.current, `揆象-奇门-${time.year}${time.month}${time.day}.png`)} /></div><div ref={ref}><div className="g"><span className="tag f">节气 {data.jieqi}</span><span className="tag">符头 {data.futou}</span><span className="tag">旬首 {data.xunShou}</span><span className="tag">旬空 {data.xunKong}</span><span className="tag">值符 {data.zhiFu}</span><span className="tag">值使 {data.zhiShi}</span><span className="tag">时马 {data.horseHour}</span><span className="tag">日马 {data.horseDay}</span></div><div className="qg9">{QIMEN_GRID.map((id) => { const cell = byPalace.get(id); if (!cell) return null; if (id === 5) return <article key={id} className="qc cen"><div className="qh"><span>中宫</span><span>寄坤</span></div><div className="qm">天禽</div><div className="qd">地盘 {cell.earthStem} 寄坤二宫</div></article>; return <article key={id} className={`qc ${cell.leadStar || cell.leadDoor ? 'use' : ''}`}><div className="qh"><span>{cell.god}</span><span>{cell.kong.length ? `${cell.kong.join('')}空` : ''}{cell.horse ? ' 马' : ''}</span></div><div className="qm">{cell.heavenStems.join('') || '—'}</div><div className="qs">{cell.star}{cell.starExtra ? ` · ${cell.starExtra}` : ''}</div><div className="qg">{cell.door}</div><div className="qx">{cell.name} {cell.direction}</div><div className="qd">地盘 {cell.earthStem}</div></article>; })}</div><div className="g"><span className="tag">{data.school}</span>{data.patterns.map((item,index) => <span className={`tag ${item.luck === '吉' ? 'grn' : 'red'}`} key={`${item.name}${index}`}>{item.luck} · {item.name} · {item.detail}</span>)}</div></div></section><div className="frow"><label className="f">用神<div className="pills">{QIMEN_TOPICS.map((item) => <button key={item.id} type="button" className={`pill ${topic === item.id ? 'on' : ''}`} onClick={() => setTopic(item.id)}>{item.label}</button>)}</div></label></div><div className="secdiv"><i /><b>解读</b><i /></div><ReadingPanel reading={readQimen(data, topic)} /><div className="ref">内容仅供文化参考</div></>}
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上传</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

