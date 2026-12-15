import { useEffect, useMemo, useRef, useState } from 'react';
import { SealMark } from '../components/SealMark.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { chartBazi, pillarLine } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { matchCharts } from '../lib/match.ts';
import { accountRequest } from '../lib/account-client.ts';
import { SAMPLE_PROFILE, profileToBirth, type Profile } from '../lib/profile.ts';
import { chartZiwei } from '../lib/ziwei.ts';
import { useProfiles } from '../state.tsx';

const ANIMAL: Record<string, string> = {
  子: '鼠', 丑: '牛', 寅: '虎', 卯: '兔', 辰: '龙', 巳: '蛇',
  午: '马', 未: '羊', 申: '猴', 酉: '鸡', 戌: '狗', 亥: '猪',
};
import { readMatch } from '../lib/read-match.ts';
import { readingText } from '../lib/reading.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';
import './match.css';

function person(seed: Partial<Profile>): Profile {
  return { ...SAMPLE_PROFILE, id: 'match', ...seed };
}

export function MatchPage() {
  const { profiles, addProfile } = useProfiles();
  const [left, setLeft] = useState<Profile>(() => person({ name: '甲', gender: 'male', year: 1990, month: 5, day: 15 }));
  const [right, setRight] = useState<Profile>(() => person({ name: '乙', gender: 'female', year: 1991, month: 6, day: 1 }));
  const [honorNote, setHonorNote] = useState('');
  const [seats, setSeats] = useState<Array<{ id: string; name: string; amountCents: number }> | null>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [tab, setTab] = useState<'overview' | 'star'>('overview');
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void accountRequest<{ seats: Array<{ id: string; name: string; amountCents: number }> }>('/api/bonds').then((result) => {
      setSeats(result.ok ? result.data.seats : []);
      if (!result.ok) setHonorNote(result.message);
    });
  }, []);
  const result = useMemo(() => matchCharts(profileToBirth(left), profileToBirth(right)), [left, right]);
  const reading = useMemo(() => readMatch(profileToBirth(left), profileToBirth(right)), [left, right]);
  const leftChart = useMemo(() => chartBazi(profileToBirth(left)), [left]);
  const rightChart = useMemo(() => chartBazi(profileToBirth(right)), [right]);
  const animals = `${ANIMAL[leftChart.pillars[0]?.zhi ?? ''] ?? '—'} / ${ANIMAL[rightChart.pillars[0]?.zhi ?? ''] ?? '—'}`;
  const spouse = useMemo(() => {
    try {
      const year = new Date().getFullYear();
      return [left, right].map((item) => {
        const palace = chartZiwei(profileToBirth(item), year).palaces.find((entry) => entry.name.includes('夫妻'));
        const stars = palace?.major.map((star) => star.name).join('、') || '无主星';
        return `${item.name}：${palace?.name ?? '夫妻宫'} ${stars}`;
      }).join('；');
    } catch {
      return '夫妻宫这次没有排成';
    }
  }, [left, right]);
  return (
    <div className="pg-match">
      <header className="ph"><div className="bc"><button type="button" className="bc-home" onClick={() => { window.history.pushState(null, '', '/'); window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); }}>首页</button> · <b>姻缘</b></div><div className="tt"><h1>姻缘</h1><SealMark char="缘" /></div><div className="sub">合盘 · 看两人的五行与年支</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
        <section className="panel"><div className="ptitle"><h2>缘分合盘</h2></div><p className="note" style={{ margin: '-6px 0 20px' }}>同一套八字看年支、月支、时支、日干、五行、纳音。分数已收成 100 制。</p><div className="match-intro-people"><div className="match-person"><div className="av">{left.name.slice(0, 1) || '甲'}</div><div className="hd">我 · {left.name || '甲'}</div></div><div className="gold match-plus">＋</div><button className="match-person match-add" type="button" onClick={() => document.getElementById('match-right')?.scrollIntoView({ block: 'center' })}><div className="av add">＋</div><div className="muted">添加对方</div></button></div></section>
        <section className="panel"><div className="ptitle"><h2>结缘金榜</h2></div><div className="crown-row">{[0, 1, 2].map((index) => { const seat = seats?.[index]; return <article className="card-s" key={index}><b>{index === 1 ? '冠中 · 缘' : `第 ${index + 1}`}</b><p>{seats == null ? '读取中' : seat?.name ?? '虚位以待'}</p><small>{seat ? `${seat.amountCents / 100} 元` : '仅收录已付清题名'}</small></article>; })}</div><button className="btn g sm" type="button" onClick={() => setBoardOpen((value) => !value)}>{boardOpen ? '收起题名' : '展开已付题名'}</button>{boardOpen && <div className="panel stack">{seats?.map((seat, index) => <p key={seat.id}>{index + 1}. {seat.name} · {seat.amountCents / 100} 元</p>)}{honorNote}</div>}</section>
        <section className="panel"><div className="ptitle"><h2>合盘总览</h2><div className="tools"><button className="btn g sm" onClick={() => setTab('overview')}>合盘总览</button><button className="btn g sm" onClick={() => setTab('star')}>红鸾星动</button></div></div>{tab === 'overview' ? <><div className="overview-board"><AxisSide person={left} role="甲方" line={pillarLine(leftChart)} parts={result.parts.slice(0, 3)} /><div className="radar-col"><Radar parts={result.parts} /><p className="fit-score"><b>{result.total}</b> / 100 <span className="result-badge"><i>缘</i>{result.label}</span></p></div><AxisSide person={right} role="对方" line={pillarLine(rightChart)} parts={result.parts.slice(3)} /></div><div className="g4">{result.parts.map((item) => <article className="card-s" key={item.name}>{item.name} · {item.score} / 100 · {item.detail}</article>)}<article className="card-s">夫妻宫 · {spouse}</article></div></> : <div className="star-board"><article className="card-s">{left.name}<p>{pillarLine(leftChart)}</p></article><div className="card-s">红鸾星动<p>生肖 {animals}</p>{spouse}</div><article className="card-s">{right.name}<p>{pillarLine(rightChart)}</p></article></div>}</section>
        <section className="row" id="match-right"><PersonForm title="甲方" value={left} onChange={setLeft} /><PersonForm title="乙方" value={right} onChange={setRight} /></section>
        <section className="panel" id="result" ref={sheetRef}><div className="ptitle"><h2>对照</h2><ResultActions text={`${result.total} ${result.label}\n${readingText(reading)}`} onExport={() => sheetRef.current && void exportNode(sheetRef.current, '揆象-合婚.png')} /></div><h2>{result.total} / 100 · {result.label}</h2><p>{pillarLine(leftChart)} ／ {pillarLine(rightChart)}</p><p>生肖 {animals}。夫妻宫：{spouse}</p><div className="g6">{result.parts.map((item) => <article className="card-s" key={item.name}>{item.name} · {item.score}<p>{item.detail}</p></article>)}</div><ReadingPanel reading={reading} /></section>
        <section className="panel"><div className="ptitle"><h2>档案</h2></div><div className="row"><label className="f">甲方命例<select value={profiles.some((item) => item.id === left.id) ? left.id : ''} onChange={(e) => { const item = profiles.find((x) => x.id === e.target.value); if (item) setLeft({ ...item }); }}><option value="">当前填写</option>{profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="f">乙方命例<select value={profiles.some((item) => item.id === right.id) ? right.id : ''} onChange={(e) => { const item = profiles.find((x) => x.id === e.target.value); if (item) setRight({ ...item }); }}><option value="">当前填写</option>{profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="btn g sm" onClick={() => addProfile({ ...right })}>保存乙方命例</button></div></section>
        <section className="panel"><div className="ptitle"><h2>案上题名</h2></div><p>付清之前，名字不会出现在公开榜上。</p><button className="btn g" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'honor-plaque', meta: `${left.name}与${right.name}` }) }).then((r) => setHonorNote(r.ok ? '题名订单已记下，待支付。' : r.message))}>记下题名</button>{honorNote}</section>
      </main><footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}

function AxisSide({ person, role, line, parts }: { person: Profile; role: string; line: string; parts: Array<{ name: string; score: number; detail: string }> }) {
  return (
    <article className="axis-side">
      <div className="person-brief">
        <b>{person.name.slice(0, 1) || role}</b>
        <h3 className="serif">{role} · {person.name}</h3>
        <p>{line}</p>
      </div>
      <ul className="axis-bars">
        {parts.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <i><em style={{ width: `${item.score}%` }} /></i>
            <strong>{item.score}</strong>
            <small>{item.detail}</small>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Radar({ parts }: { parts: Array<{ name: string; score: number }> }) {
  const cx = 180;
  const cy = 180;
  const radius = 112;
  const point = (index: number, score: number) => {
    const angle = (-90 + index * (360 / parts.length)) * Math.PI / 180;
    const span = 24 + (score / 100) * radius;
    return `${cx + Math.cos(angle) * span},${cy + Math.sin(angle) * span}`;
  };
  const ring = (scale: number) => parts.map((_, index) => {
    const angle = (-90 + index * (360 / parts.length)) * Math.PI / 180;
    return `${cx + Math.cos(angle) * radius * scale},${cy + Math.sin(angle) * radius * scale}`;
  }).join(' ');
  return (
    <svg className="radar radar-lg" viewBox="0 0 360 360" role="img" aria-label="合婚分轴">
      <defs>
        <radialGradient id="radar-fill" cx="50%" cy="40%">
          <stop offset="0" stopColor="#f0dca0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#a85a62" stopOpacity="0.18" />
        </radialGradient>
      </defs>
      {[1, 0.66, 0.33].map((scale) => <polygon key={scale} points={ring(scale)} fill="none" stroke="rgba(212,176,106,.4)" />)}
      <polygon points={parts.map((item, index) => point(index, item.score)).join(' ')} fill="url(#radar-fill)" stroke="#f0dca0" strokeWidth="2.4" />
      {parts.map((item, index) => {
        const angle = (-90 + index * (360 / parts.length)) * Math.PI / 180;
        return <text key={item.name} x={cx + Math.cos(angle) * 148} y={cy + Math.sin(angle) * 148} textAnchor="middle" dominantBaseline="middle" fill="#f4ead2" fontSize="13">{item.name}</text>;
      })}
    </svg>
  );
}

function PersonForm({ title, value, onChange }: { title: string; value: Profile; onChange: (next: Profile) => void }) {
  function patch(part: Partial<Profile>) {
    onChange({ ...value, ...part });
  }
  return (
    <fieldset className="panel">
      <legend className="serif">{title}</legend>
      <div className="frow">
        <label className="f">姓名<input value={value.name} onChange={(e) => patch({ name: e.target.value })} /></label>
        <div className="field">性别
          <div className="mx-seg" role="radiogroup" aria-label="性别">
            <button type="button" className={value.gender === 'male' ? 'on' : ''} onClick={() => patch({ gender: 'male' })}>男</button>
            <button type="button" className={value.gender === 'female' ? 'on' : ''} onClick={() => patch({ gender: 'female' })}>女</button>
          </div>
        </div>
      </div>
      <SolarWhen year={value.year} month={value.month} day={value.day} hour={value.hour} minute={value.minute} onChange={patch}>
        <div className="frow">
          <label className="f">年<input type="number" value={value.year} onChange={(e) => patch({ year: Number(e.target.value) })} /></label>
          <label className="field">月<input type="number" value={value.month} onChange={(e) => patch({ month: Number(e.target.value) })} /></label>
          <label className="field">日<input type="number" value={value.day} onChange={(e) => patch({ day: Number(e.target.value) })} /></label>
          <label className="field">时<input type="number" value={value.hour} onChange={(e) => patch({ hour: Number(e.target.value) })} /></label>
        </div>
      </SolarWhen>
    </fieldset>
  );
}
