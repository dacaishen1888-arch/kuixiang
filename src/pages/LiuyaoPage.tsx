import { useRef, useState } from 'react';
import { ResultActions } from '../components/ResultActions.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { exportNode } from '../lib/export-png.ts';
import { castByTime, chartFromLines, coinsToValue, type Hexagram, type LiuYaoChart, type Yao } from '../lib/liuyao.ts';
import { playTone } from '../lib/sound.ts';
import { readLiuyao } from '../lib/read-liuyao.ts';
import { readingText } from '../lib/reading.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
import { scrollToResult } from '../lib/viewport.ts';

const NOTE_PRICE = PRODUCTS.find((item) => item.id === 'liuyao-note');

type Face = 2 | 3;

const YAO_NAME = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];

function YaoMark({ yang, moving, ghost }: { yang: boolean; moving: boolean; ghost?: boolean }) {
  return (
    <span className={`yao-mark ${yang ? 'is-yang' : 'is-yin'} ${ghost ? 'is-ghost' : ''}`}>
      <i />
      {!yang && <i />}
      {moving && <b aria-hidden="true">{yang ? '○' : '×'}</b>}
    </span>
  );
}

function plainLines(hex: Hexagram): { yang: boolean }[] {
  return hex.key.split('').map((bit) => ({ yang: bit === '1' }));
}

function HexColumn({
  role,
  name,
  sub,
  annotated,
  ghost,
  lines,
}: {
  role: string;
  name: string;
  sub: string;
  annotated?: boolean;
  ghost?: boolean;
  lines: { yang: boolean; moving?: boolean; god?: string; relative?: string; najia?: string; marker?: string }[];
}) {
  const shown = [...lines].reverse();
  return (
    <section className="hex-col">
      <header>
        <span>{role}</span>
        <b className="serif">{name || '—'}</b>
        <em>{sub}</em>
      </header>
      <div className="yao-stack">
        {shown.map((line, index) => (
          <div className={annotated ? 'yao-row' : 'yao-row plain'} key={`${role}${index}`}>
            {annotated && <span className="yao-god">{line.god}</span>}
            <YaoMark yang={line.yang} moving={Boolean(line.moving)} ghost={ghost} />
            {annotated && <span>{line.relative}</span>}
            {annotated && <span className="serif">{line.najia}</span>}
            {annotated && <span className="yao-mark-word">{line.marker || ''}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

function blankLines() {
  return Array.from({ length: 6 }, () => ({ yang: true }));
}

export function LiuyaoPage() {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [chart, setChart] = useState<LiuYaoChart | null>(null);
  const [coins, setCoins] = useState<Face[][]>([]);
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState('');
  const [note, setNote] = useState('');

  function shake() {
    if (busy) return;
    setBusy(true);
    setCoins([]);
    setChart(null);
    const tossed: Face[][] = Array.from({ length: 6 }, () => [
      Math.random() < 0.5 ? 2 : 3,
      Math.random() < 0.5 ? 2 : 3,
      Math.random() < 0.5 ? 2 : 3,
    ]);
    tossed.forEach((row, index) => {
      window.setTimeout(() => {
        playTone(280 + index * 36, 0.06);
        setCoins((prev) => [...prev, row]);
        if (index === tossed.length - 1) {
          const now = new Date();
          const day = castByTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours());
          setChart(chartFromLines(tossed.map((line) => coinsToValue(line)), day.dayStem));
          setBusy(false);
          scrollToResult();
        }
      }, 420 * (index + 1));
    });
  }

  function byClock() {
    const now = new Date();
    setCoins([]);
    setChart(castByTime(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours()));
    scrollToResult();
  }

  const moving = chart?.lines.filter((line) => line.moving) ?? [];
  const originalLines: Yao[] | { yang: boolean }[] = chart?.lines ?? blankLines();

  return (
    <div className="liuyao-page stack">
      <div className="liuyao-split">
      <section className="panel cast-panel">
        <div className="cast-bar">
          <div className={`coin-stage ${busy ? 'is-live' : ''}`} aria-label="三枚铜钱">
            {[0, 1, 2].map((index) => {
              const face = coins.at(-1)?.[index];
              return (
                <span className={`cash-coin ${busy ? 'is-spin' : ''}`} key={index} style={{ animationDelay: `${index * 0.08}s` }}>
                  <b className="serif">{face === 3 ? '背' : '字'}</b>
                </span>
              );
            })}
          </div>
          <p className="note">第 {Math.min(6, coins.length + (busy ? 1 : 0)) || 0} / 6 爻{busy ? ' · 铜钱还在落' : coins.length === 6 ? ' · 六爻已齐' : ''}</p>
          <div className="cast-copy">
            <h2 className="serif">铜钱</h2>
            <details>
              <summary>分步说明</summary>
              <ol className="note">
                <li>择问：先把事情写成一句。</li>
                <li>投钱：三枚一起摇，字为二，背为三。</li>
                <li>解读：世应和动爻写在卦下。三字为老阴，三背为老阳，皆动。</li>
              </ol>
            </details>
            <label className="field">所问
              <input value={question} maxLength={40} placeholder="例如 这周要不要换工作" onChange={(event) => setQuestion(event.target.value)} />
            </label>
          </div>
          <div className="actions">
            <button className="btn" onClick={shake} disabled={busy}>{busy ? '摇动中' : '摇卦'}</button>
            <button className="btn line" onClick={byClock} disabled={busy}>按此刻起卦</button>
            <button className="btn ghost" type="button" disabled={question.trim().length < 2} onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'liuyao-note', meta: question.trim() }) }).then((result) => setNote(result.ok ? `专问已记下，${NOTE_PRICE ? formatYuan(NOTE_PRICE.amountCents) : ''}，待支付。本地这一卦仍然只是刚才摇出来的。` : result.message))}>为这问记一单</button>
          </div>
        </div>
        {note && <p className="callout">{note}</p>}
        {coins.length > 0 && (
          <div className="toss-log">
            {coins.map((row, index) => (
              <div key={index}>
                <b>{YAO_NAME[index]}</b>
                <span>{row.map((face) => (face === 3 ? '背' : '字')).join(' ')}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <aside className="panel hex-preview">
        <h2 className="serif">卦象预览</h2>
        <ol>
          {YAO_NAME.map((name, index) => {
            const row = coins[index];
            const value = row ? coinsToValue(row) : 0;
            const yang = value % 2 === 1;
            return (
              <li key={name}>
                <b>{name}</b>
                <i className={row ? (yang ? 'is-yang' : 'is-yin') : ''}>{row ? (yang ? '▅▅▅' : '▅ ▅') : '待摇'}</i>
              </li>
            );
          })}
        </ol>
      </aside>
      </div>
      <div className="stack" id="result">
      <div className="hex-board">
        <HexColumn
          role="本卦"
          name={chart?.original.name ?? '待起'}
          sub={chart ? `${chart.palace}宫 · 日干${chart.dayStem}` : '六神 · 爻象 · 六亲 · 纳甲 · 世应'}
          annotated={Boolean(chart)}
          ghost={!chart}
          lines={originalLines}
        />
        <HexColumn
          role="变卦"
          name={chart?.changed.name ?? '待起'}
          sub={chart ? `上${chart.changed.upper} 下${chart.changed.lower}` : '动爻变化之后'}
          ghost={!chart}
          lines={chart ? plainLines(chart.changed) : blankLines()}
        />
        <HexColumn
          role="互卦"
          name={chart?.mutual.name ?? '待起'}
          sub={chart ? `上${chart.mutual.upper} 下${chart.mutual.lower}` : '二三四与三四五爻'}
          ghost={!chart}
          lines={chart ? plainLines(chart.mutual) : blankLines()}
        />
      </div>

      <div className="hex-notes">
        <article className="panel">
          <h2 className="serif">卦辞</h2>
          <p>{chart ? `${chart.original.name}。${chart.original.judgment}` : '起卦之后，这里写本卦卦辞。'}</p>
        </article>
        <article className="panel">
          <h2 className="serif">动爻</h2>
          {chart && moving.length === 0 && <p className="note">这一卦没有动爻。</p>}
          {!chart && <p className="note">老阳标 ○，老阴标 ×。爻辞写在这里。</p>}
          {chart && moving.map((line) => (
            <p className="yao-quote" key={line.index}>
              <b>{YAO_NAME[line.index - 1]} {line.yang ? '○' : '×'}</b>
              <span>{chart.original.lines[line.index - 1]}</span>
            </p>
          ))}
        </article>
        <article className="panel">
          <h2 className="serif">变卦与互卦</h2>
          {chart ? (
            <>
              <p><b className="serif">{chart.changed.name}</b>。{chart.changed.judgment}</p>
              <p className="note"><b className="serif">{chart.mutual.name}</b>。{chart.mutual.judgment}</p>
            </>
          ) : (
            <p className="note">变卦看动爻翻转之后，互卦取中间四爻。</p>
          )}
        </article>
      </div>
      {chart && (
        <div ref={sheetRef}>
          <ResultActions
            text={`${chart.original.name}之${chart.changed.name}\n${readingText(readLiuyao(chart))}`}
            onExport={() => sheetRef.current && void exportNode(sheetRef.current, `揆象-六爻-${chart.original.name}.png`)}
          />
          <ReadingPanel reading={readLiuyao(chart)} />
        </div>
      )}
      </div>
    </div>
  );
}
