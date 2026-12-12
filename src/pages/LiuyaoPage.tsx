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
import './liuyao.css';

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

function HexColumn({ role, name, sub, annotated, ghost, lines }: { role: string; name: string; sub: string; annotated?: boolean; ghost?: boolean; lines: { yang: boolean; moving?: boolean; god?: string; relative?: string; najia?: string; marker?: string }[] }) {
  const shown = [...lines].reverse();
  return <section className="panel hex-column"><div className="muted hex-role">{role}</div><div className="hd hex-name">{name}</div><div className="hx">{shown.map((line, index) => <YaoMark key={`${role}${index}`} yang={line.yang} moving={Boolean(line.moving)} ghost={ghost} />)}</div><div className="note hex-sub">{sub}{annotated ? ` · ${shown.map((line) => [line.god, line.relative, line.najia, line.marker].filter(Boolean).join('')).filter(Boolean).join(' · ')}` : ''}</div></section>;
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
  const [guide, setGuide] = useState(0);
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
    <div className="pg-liuyao">
      <div className="nav" aria-hidden="true" />
      <header className="ph"><div className="bc">首页 · <b>六爻</b></div><div className="tt"><h1>六爻</h1><div className="seal">卦</div></div><div className="sub">看这件事此刻宜进还是宜等</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <div className="row">
          <section className="panel c1 liuyao-casting">
            <div className="liuyao-mode"><div className="seg" role="tablist" aria-label="起卦方式"><button type="button" className={guide === 0 ? 'on' : ''} onClick={() => setGuide(0)}>铜钱</button><button type="button" className={guide === 1 ? 'on' : ''} onClick={() => setGuide(1)}>分步说明</button></div></div>
            <div className={`coin-stage ${busy ? 'is-live' : ''}`} aria-label="三枚铜钱">{[0, 1, 2].map((index) => { const face = coins.at(-1)?.[index]; return <span className={`cash-coin ${busy ? 'is-spin' : ''}`} key={index} style={{ animationDelay: `${index * .08}s` }}><CashCoin front={face !== 3} id={`c${index}`} /></span>; })}</div>
            <div className="liuyao-progress">第 {Math.min(6, coins.length + (busy ? 1 : 0)) || 0} / 6 爻 · 字面朝上</div>
            {guide === 1 && <p className="note liuyao-guide">先把所问写成一句；三枚一起摇，字为二、背为三；起卦后看世应、动爻和变卦。</p>}
            <div className="liuyao-question"><label className="f">所问<input className="in ph-t" value={question} maxLength={40} placeholder="例如 这周要不要换工作" onChange={(event) => setQuestion(event.target.value)} /></label></div>
            <div className="liuyao-actions"><button className="btn p" type="button" onClick={shake} disabled={busy}>{busy ? '摇动中' : '摇卦'}</button><button className="btn g" type="button" onClick={byClock} disabled={busy}>按此刻起卦</button><span className="liuyao-spacer" /><button className="btn g" type="button" disabled={question.trim().length < 2} onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'liuyao-note', meta: question.trim() }) }).then((result) => setNote(result.ok ? `专问已记下，${NOTE_PRICE ? formatYuan(NOTE_PRICE.amountCents) : ''}，待支付。本地起卦结果不变。` : result.message))}>为这问记一单</button></div>
            {note && <p className="note">{note}</p>}
          </section>
          <aside className="panel liuyao-preview"><div className="ptitle"><h2>卦象预览</h2></div>{YAO_NAME.map((name, index) => { const row = coins[index]; const value = row ? coinsToValue(row) : 0; const yang = value % 2 === 1; return <div className="yl" key={name}><span className="muted">{name}</span><span className="ybar"><i style={{ width: row ? '100%' : '0%', borderStyle: row ? 'solid' : 'dashed' }} /></span><span className="note">{row ? (yang ? '阳爻' : '阴爻') : '待摇'}</span></div>; })}</aside>
        </div>
        <div className="g3 liuyao-hexes"><HexColumn role="本卦" name={chart?.original.name ?? '待起'} sub={chart ? `${chart.palace}宫 · 日干${chart.dayStem}` : '六神 · 爻象 · 六亲 · 纳甲 · 世应'} annotated={Boolean(chart)} lines={originalLines} /><HexColumn role="变卦" name={chart?.changed.name ?? '待起'} sub={chart ? `${chart.changed.upper} · ${chart.changed.lower}` : '动爻变化之后'} lines={chart ? plainLines(chart.changed) : blankLines()} /><HexColumn role="互卦" name={chart?.mutual.name ?? '待起'} sub={chart ? `${chart.mutual.upper} · ${chart.mutual.lower}` : '二三四与三四五爻'} lines={chart ? plainLines(chart.mutual) : blankLines()} /></div>
        <div className="secdiv"><i /><b>解读</b><i /></div>
        <div ref={sheetRef} className="liuyao-reading"><div className="read"><article className="rb"><h3>卦辞</h3><p>{chart ? `${chart.original.name} · ${chart.original.judgment}` : '起卦之后，这里写本卦卦辞。'}</p></article><article className="rb"><h3>动爻</h3>{chart ? moving.length ? moving.map((line) => <p key={line.index}>{YAO_NAME[line.index - 1]} · {chart.original.lines[line.index - 1]}</p>) : <p>这一卦没有动爻。</p> : <p>老阳标 ○，老阴标 ×。爻辞写在这里。</p>}</article><article className="rb full"><h3>变卦与互卦</h3>{chart ? <><p>{chart.changed.name} · {chart.changed.judgment}</p><p>{chart.mutual.name} · {chart.mutual.judgment}</p></> : <p>变卦看动爻翻转之后，互卦取中间四爻。</p>}</article></div>{chart && <><ResultActions text={`${chart.original.name}之${chart.changed.name}\n${readingText(readLiuyao(chart))}`} onExport={() => sheetRef.current && void exportNode(sheetRef.current, `揆象-六爻-${chart.original.name}.png`)} /><ReadingPanel reading={readLiuyao(chart)} /></>}</div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function CashCoin({ front, id }: { front: boolean; id: string }) {
  const rim = `r${id}`;
  const body = `b${id}`;
  const patina = `p${id}`;
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id={body} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#e9cf8e" />
          <stop offset=".45" stopColor="#b8904c" />
          <stop offset=".8" stopColor="#7d5a2a" />
          <stop offset="1" stopColor="#5a3f1c" />
        </radialGradient>
        <radialGradient id={patina} cx="70%" cy="75%" r="45%">
          <stop offset="0" stopColor="#4f7a5e" stopOpacity=".45" />
          <stop offset="1" stopColor="#4f7a5e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e2ad" />
          <stop offset=".5" stopColor="#9c7538" />
          <stop offset="1" stopColor="#4e3517" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill={`url(#${rim})`} />
      <circle cx="100" cy="100" r="86" fill={`url(#${body})`} />
      <circle cx="100" cy="100" r="86" fill={`url(#${patina})`} />
      <circle cx="100" cy="100" r="86" fill="none" stroke="#5a3f1c" strokeWidth="1.5" opacity=".7" />
      <rect x="78" y="78" width="44" height="44" fill="none" stroke={`url(#${rim})`} strokeWidth="7" />
      <rect x="82" y="82" width="36" height="36" fill="#1c1320" />
      <rect x="82" y="82" width="36" height="36" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="2" />
      {front ? (
        <g fill="#4a3213" stroke="#f0d896" strokeWidth=".8" fontFamily="KX Serif, Noto Serif SC, serif" fontWeight="900" fontSize="30" textAnchor="middle" style={{ paintOrder: 'stroke' }}>
          <text x="100" y="66">揆</text>
          <text x="100" y="158">象</text>
          <text x="146" y="111">通</text>
          <text x="54" y="111">宝</text>
        </g>
      ) : (
        <>
          <path d="M70 60 A34 34 0 0 0 130 60" fill="none" stroke="#5a3f1c" strokeWidth="4" strokeLinecap="round" opacity=".75" />
          <circle cx="100" cy="148" r="4" fill="#5a3f1c" opacity=".75" />
        </>
      )}
      <ellipse cx="72" cy="58" rx="30" ry="14" fill="#fff" opacity=".12" transform="rotate(-30 72 58)" />
    </svg>
  );
}
