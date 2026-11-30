import { useState } from 'react';
import { castByTime, chartFromLines, coinsToValue, type LiuYaoChart } from '../lib/liuyao.ts';

type Face = 2 | 3;

export function LiuyaoPage() {
  const [chart, setChart] = useState<LiuYaoChart | null>(null);
  const [coins, setCoins] = useState<Face[][]>([]);
  const [busy, setBusy] = useState(false);

  function shake() {
    setBusy(true);
    window.setTimeout(() => {
      const tossed: Face[][] = Array.from({ length: 6 }, () => [
        Math.random() < 0.5 ? 2 : 3,
        Math.random() < 0.5 ? 2 : 3,
        Math.random() < 0.5 ? 2 : 3,
      ]);
      setCoins(tossed);
      const now = new Date();
      const day = castByTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours());
      setChart(chartFromLines(tossed.map((row) => coinsToValue(row)), day.dayStem));
      setBusy(false);
    }, 600);
  }

  function byClock() {
    const now = new Date();
    setCoins([]);
    setChart(castByTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours()));
  }

  return (
    <div className="page stack">
      <p className="note">三枚铜钱：字为 2，背为 3。六为老阴，九为老阳，皆动。也可按此刻的月日时辰起一卦。卦辞用通行《周易》原文。</p>
      <div className="row">
        <button className={`btn ${busy ? 'shake' : ''}`} onClick={shake}>摇卦</button>
        <button className="btn line" onClick={byClock}>按此刻起卦</button>
      </div>
      {coins.length > 0 && (
        <div className={`coin-rows ${busy ? 'shake' : ''}`}>
          {coins.map((row, index) => (
            <div key={index} className="coin-row">
              {row.map((face, coin) => <span key={coin} className={face === 3 ? 'back' : ''}>{face === 3 ? '背' : '字'}</span>)}
            </div>
          ))}
        </div>
      )}
      {chart && (
        <article className="panel stack">
          <h2 className="serif">{chart.original.name} 之 {chart.changed.name}</h2>
          <p className="muted">{chart.palace}宫 · 互卦{chart.mutual.name} · 日干{chart.dayStem}</p>
          <p>{chart.original.judgment}</p>
          <ol className="yao-list">
            {[...chart.lines].reverse().map((line) => (
              <li key={line.index}>
                <b>{line.god}</b>
                <span className={line.yang ? 'yang' : 'yin'}>{line.yang ? '———' : '— —'}</span>
                <span>{line.relative} {line.najia} {line.marker}</span>
                {line.moving && <em>动</em>}
              </li>
            ))}
          </ol>
          {chart.lines.some((line) => line.moving) && (
            <p className="note">动爻：{chart.lines.filter((line) => line.moving).map((line) => chart.original.lines[line.index - 1]).join(' ')}</p>
          )}
        </article>
      )}
    </div>
  );
}
