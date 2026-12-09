import { useMemo, useRef, useState } from 'react';
import { ResultActions } from '../components/ResultActions.tsx';
import { resolveMoment } from '../lib/birth.ts';
import { exportNode } from '../lib/export-png.ts';
import { profileToBirth } from '../lib/profile.ts';
import { chartQimen, QIMEN_GRID, type CivilTime } from '../lib/qimen.ts';
import { QIMEN_TOPICS, readQimen, type QimenTopic } from '../lib/read-qimen.ts';
import { readingText } from '../lib/reading.ts';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { useProfiles } from '../state.tsx';
import { scrollToResult } from '../lib/viewport.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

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
    <div className="workbench">
      <aside className="panel stack no-print">
        <SolarWhen
          year={time.year}
          month={time.month}
          day={time.day}
          hour={time.hour}
          minute={time.minute}
          onChange={(patch) => setTime((prev) => ({ ...prev, ...patch }))}
        >
          <div className="timebar">
            <label className="field">年<input type="number" value={time.year} onChange={(e) => set('year', Number(e.target.value))} /></label>
            <label className="field">月<input type="number" value={time.month} onChange={(e) => set('month', Number(e.target.value))} /></label>
            <label className="field">日<input type="number" value={time.day} onChange={(e) => set('day', Number(e.target.value))} /></label>
            <label className="field">时<input type="number" value={time.hour} onChange={(e) => set('hour', Number(e.target.value))} /></label>
            <label className="field">分<input type="number" value={time.minute} onChange={(e) => set('minute', Number(e.target.value))} /></label>
          </div>
        </SolarWhen>
        <button type="button" className="btn mobile-only" onClick={scrollToResult}>查看盘面</button>
        <div className="actions">
        <button className="btn" onClick={() => { setTime(nowTime()); scrollToResult(); }}>用现在</button>
        <button className="btn ghost" onClick={() => {
          const moment = resolveMoment(profileToBirth(draft));
          setTime(moment.used);
          scrollToResult();
        }}>用命主时刻</button>
        </div>
        <p className="note">本盘用时家转盘、拆补定局，中宫寄坤，不是阴盘或茅山。时刻按北京时间。命主若填了农历或真太阳时，这里会改成换算后的公历时刻。</p>
      </aside>
      <div id="result">
        {chart.error && <div className="error">{chart.error}</div>}
        {data && (
          <>
            <div className="section-title">
              <h2 className="serif">{data.label}</h2>
              <ResultActions
                text={data ? `揆象奇门 ${data.label}\n${data.dayGanZhi}日 ${data.hourGanZhi}时\n旬首${data.xunShou} 旬空${data.xunKong}\n值符${data.zhiFu} 值使${data.zhiShi}\n${data.patterns.map((item) => `${item.luck}${item.name}`).join(' ')}\n\n${readingText(readQimen(data, topic))}` : ''}
                onExport={() => ref.current && void exportNode(ref.current, `揆象-奇门-${time.year}${time.month}${time.day}.png`)}
              />
            </div>
            <div ref={ref}>
              <BrandCaption kicker="奇门遁甲" detail={`${data.dayGanZhi}日 ${data.hourGanZhi}时`} />
              <div className="facts">
                <span className="fact">节气 <b>{data.jieqi}</b></span>
                <span className="fact">符头 <b>{data.futou}</b></span>
                <span className="fact">旬首 <b>{data.xunShou}</b></span>
                <span className="fact">旬空 <b>{data.xunKong}</b></span>
                <span className="fact">值符 <b>{data.zhiFu}</b></span>
                <span className="fact">值使 <b>{data.zhiShi}</b></span>
                <span className="fact">时马 <b>{data.horseHour}</b></span>
                <span className="fact">日马 <b>{data.horseDay}</b></span>
              </div>
              <p className="phone-note">九宫按屏宽排列，字多时在格子里换行。</p>
              <div className="qimen-stage">
              <div className="qimen">
                {QIMEN_GRID.map((id) => {
                  const cell = byPalace.get(id);
                  if (!cell) return null;
                  if (id === 5) {
                    return (
                      <article key={id} className="qcell">
                        <div className="qtop"><span>中宫</span><span>寄坤</span></div>
                        <div className="qstem serif">天禽</div>
                        <div className="qmid note">地盘 {cell.earthStem} 寄坤二宫</div>
                      </article>
                    );
                  }
                  return (
                    <article key={id} className={`qcell ${cell.leadStar ? 'lead' : ''} ${cell.leadDoor ? 'doorlead' : ''}`}>
                      <div className="qtop">
                        <span>{cell.god}</span>
                        <span>{cell.kong.length ? `${cell.kong.join('')}空` : ''}{cell.horse ? ' 马' : ''}</span>
                      </div>
                      <div className="qstem serif">{cell.heavenStems.join('') || '—'}</div>
                      <div className="qmid">
                        <div>{cell.star}{cell.starExtra ? ` · ${cell.starExtra}` : ''}</div>
                        <div>{cell.door}门</div>
                      </div>
                      <div className="qbot">
                        <span>{cell.name}{cell.direction}</span>
                        <span>地 {cell.earthStem}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
              <aside className="qimen-side">
              <div className="panel">
                <h2 className="serif">格局</h2>
                {data.patterns.length === 0 && <p className="note">这一时辰没有检出基础吉凶格。</p>}
                <div className="patterns">
                  {data.patterns.map((item, index) => (
                    <div className="pat" key={`${item.name}${index}`}>
                      <b className={`luck-${item.luck}`}>{item.luck}</b>
                      <span><b>{item.name}</b> · {item.detail}</span>
                    </div>
                  ))}
                </div>
                <p className="note">{data.school}</p>
              </div>
              <div className="field">
                用神
                <div className="mx-pills" role="radiogroup" aria-label="用神">
                  {QIMEN_TOPICS.map((item) => (
                    <button key={item.id} type="button" className={topic === item.id ? 'on' : ''} onClick={() => setTopic(item.id)}>{item.label}</button>
                  ))}
                </div>
              </div>
              </aside>
              </div>
              <ReadingPanel reading={readQimen(data, topic)} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
