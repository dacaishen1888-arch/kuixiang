import { useEffect, useMemo, useRef, useState } from 'react';
import { ResultActions } from '../components/ResultActions.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { chartBazi, pillarLine } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { matchCharts } from '../lib/match.ts';
import { accountRequest } from '../lib/account-client.ts';
import { formatYuan, PRODUCTS } from '../lib/account-model.ts';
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
    <div className="pg-match match-page">
      <div className="nav" aria-hidden="true" />
      <header className="ph"><div className="bc">首页 · <b>姻缘</b></div><div className="tt"><h1>姻缘</h1><div className="seal">缘</div></div><div className="sub">双人合盘，参看相处中的互补与磨合</div><div className="rule"><i /><s /><i /></div></header>
      <main className="wrap">
      <header className="panel match-banner">
        <h2 className="serif">缘分合盘</h2>
        <p>同一套八字看年支、月支、时支、日干、五行、纳音。分数已收成 100 制。</p>
      </header>
      <div className="stack">
      <div className="pair-avatars">
        <div className="avatar"><b>{left.name.slice(0, 1) || '我'}</b><span>我 · {left.name}</span></div>
        <p className="fit-score"><b className="serif">{result.total}</b><em>{result.label}</em></p>
        <button className="avatar" type="button" onClick={() => document.getElementById('match-right')?.scrollIntoView({ block: 'center' })}><b>{right.name.slice(0, 1) || '＋'}</b><span>对方 · {right.name}</span></button>
      </div>
      <section className="panel">
      <h2 className="serif">结缘金榜</h2>
      <div className="crown-row">
        {[0, 1, 2].map((index) => {
          const seat = seats?.[index];
          return (
            <article key={index} className={index === 1 ? 'crown crown-mid' : 'crown'}>
              <b>{index === 1 ? '冠席 · 中' : `冠 ${index + 1}`}</b>
              <p className="serif">{seats == null ? '…' : seat ? seat.name : '虚位以待'}</p>
              <small>{seat ? `${seat.amountCents / 100} 元` : seats == null ? '正在读取已付清的题名' : '尚无已付清的题名'}</small>
            </article>
          );
        })}
      </div>
      <button className="btn line" type="button" onClick={() => setBoardOpen((value) => !value)}>展开已付题名</button>
      </section>
      {boardOpen && (
        <section className="panel stack">
          <h2 className="serif">结缘金榜</h2>
          {seats == null ? <p className="note">正在读取…</p> : seats.length === 0 ? (
            <div className="empty-state"><p className="serif">虚位以待</p><p>只收录已付清的案上题名。未支付的名字不会出现在这里。</p></div>
          ) : (
            <ol className="shrine-list">{seats.map((seat, index) => <li key={seat.id}><b>{index + 1}</b><span>{seat.name}</span><em>{seat.amountCents / 100} 元</em></li>)}</ol>
          )}
          {honorNote && <p className="note">{honorNote}</p>}
        </section>
      )}
      <div className="match-tabs" role="tablist">
        <button type="button" className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>合盘总览</button>
        <button type="button" className={tab === 'star' ? 'on' : ''} onClick={() => setTab('star')}>红鸾星动</button>
      </div>
      {tab === 'star' ? (
        <section className="panel star-board">
          <article className="person-brief">
            <b>{left.name.slice(0, 1)}</b>
            <h3 className="serif">{left.name}</h3>
            <p>{pillarLine(leftChart)}</p>
            <p>生肖 {ANIMAL[leftChart.pillars[0]?.zhi ?? ''] ?? '—'}</p>
            <p>{spouse.split('；')[0]}</p>
          </article>
          <div className="star-core">
            <h2 className="serif">红鸾星动</h2>
            <p>生肖 {animals}</p>
            <p className="note">夫妻宫只作星曜对照，不另合成一个分数。</p>
          </div>
          <article className="person-brief">
            <b>{right.name.slice(0, 1)}</b>
            <h3 className="serif">{right.name}</h3>
            <p>{pillarLine(rightChart)}</p>
            <p>生肖 {ANIMAL[rightChart.pillars[0]?.zhi ?? ''] ?? '—'}</p>
            <p>{spouse.split('；')[1] ?? spouse}</p>
          </article>
        </section>
      ) : (
        <section className="panel overview-board">
          <AxisSide person={left} role="我" line={pillarLine(leftChart)} parts={result.parts.slice(0, 3)} />
          <div className="radar-col">
            <Radar parts={result.parts} />
            <p className="fit-score"><b className="serif">{result.total}</b><span> / 100</span><em>{result.label}</em></p>
          </div>
          <AxisSide person={right} role="对方" line={pillarLine(rightChart)} parts={result.parts.slice(3)} />
        </section>
      )}
      <div className="match-quad">
        <article className="panel"><h3 className="serif">年支 · 月支 · 时支</h3><p>{result.parts.filter((item) => ['年支', '月支', '时支'].includes(item.name)).map((item) => `${item.name} ${item.score} / 100 ${item.detail}`).join('。')}</p></article>
        <article className="panel"><h3 className="serif">日干 · 五行</h3><p>{result.parts.filter((item) => ['日干', '五行'].includes(item.name)).map((item) => `${item.name} ${item.score} / 100 ${item.detail}`).join('。')}</p></article>
        <article className="panel"><h3 className="serif">纳音</h3><p>{result.parts.filter((item) => item.name === '纳音').map((item) => `${item.score} / 100 ${item.detail}`).join('')}</p></article>
        <article className="panel"><h3 className="serif">夫妻宫</h3><p>{spouse}</p></article>
      </div>
      <p className="note">{result.parts.map((part) => `${part.name}${part.score}`).join(' · ')} · {spouse}</p>
      <div className="row">
        <label className="field">甲方命例
          <select value={profiles.some((item) => item.id === left.id) ? left.id : ''} onChange={(event) => {
            const found = profiles.find((item) => item.id === event.target.value);
            if (found) setLeft({ ...found });
          }}>
            <option value="">当前填写</option>
            {profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="field">乙方命例
          <select value={profiles.some((item) => item.id === right.id) ? right.id : ''} onChange={(event) => {
            const found = profiles.find((item) => item.id === event.target.value);
            if (found) setRight({ ...found });
          }}>
            <option value="">当前填写</option>
            {profiles.map((item) => <option key={`r-${item.id}`} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button className="btn line" type="button" onClick={() => addProfile({ ...right, name: right.name === '乙' ? '乙方' : right.name })}>把乙方存成命例</button>
      </div>
      <div className="match-grid" id="match-right">
        <PersonForm title="甲方" value={left} onChange={setLeft} />
        <PersonForm title="乙方" value={right} onChange={setRight} />
      </div>
      </div>
      <div ref={sheetRef} className="stack" id="result">
      <div className="section-title">
        <h2 className="serif">对照</h2>
        <ResultActions
          text={`${result.total} ${result.label}\n${readingText(reading)}`}
          onExport={() => sheetRef.current && void exportNode(sheetRef.current, '揆象-合婚.png')}
        />
      </div>
      <article className="panel stack">
        <div className="match-score">
          <b className="serif">{result.total} / 100</b>
          <div>
            <h2 className="serif">{result.label}</h2>
            <p className="muted">{pillarLine(chartBazi(profileToBirth(left)))}　／　{pillarLine(chartBazi(profileToBirth(right)))}</p>
          </div>
        </div>
        <div className="track"><span style={{ width: `${Math.max(0, Math.min(100, result.total))}%`, background: 'var(--gold)' }} /></div>
        <p>生肖 {animals}。紫微夫妻宫：{spouse}。</p>
        <p className="note">关系只作文化对照：年支看生肖，八字看日干五行，夫妻宫看星曜落点。三者不必合成一个分数。</p>
        <ul className="parts">
          {result.parts.map((item) => (
            <li key={item.name}><b>{item.name}</b><span>{item.score}</span><em>{item.detail}</em></li>
          ))}
        </ul>
      </article>
      <ReadingPanel reading={reading} />
      <section className="panel stack">
        <h2 className="serif">案上题名</h2>
        <p className="note">若要把两人的名字留在合婚页上，可以记一笔待支付。付清之前，名字不会出现在公开榜上。</p>
        <button className="btn line" type="button" onClick={() => void accountRequest('/api/recharge/orders', {
          method: 'POST',
          body: JSON.stringify({ productId: 'honor-plaque', meta: `${left.name}与${right.name}` }),
        }).then((result) => setHonorNote(result.ok ? '题名订单已记下，待支付。' : result.message))}>记下题名</button>
        {honorNote && <p className="callout">{honorNote}</p>}
      </section>
      </div>
      <div className="match-dock">
        <button className="btn line" type="button" onClick={() => { window.history.pushState(null, '', '/records'); window.dispatchEvent(new PopStateEvent('popstate')); }}>编辑档案</button>
        <button className="btn gold" type="button" onClick={() => void accountRequest('/api/recharge/orders', { method: 'POST', body: JSON.stringify({ productId: 'honor-plaque', meta: `${left.name}与${right.name}` }) }).then((order) => setHonorNote(order.ok ? `合盘题名已记下，${formatYuan(PRODUCTS.find((item) => item.id === 'honor-plaque')?.amountCents ?? 0)}，待支付。` : order.message))}>解锁基础合盘</button>
      </div>
      </main>
      <footer className="foot"><span>揆象 · 愿看盘的人，心安即可</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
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
    <fieldset className="panel stack">
      <legend className="serif">{title}</legend>
      <div className="row">
        <label className="field">姓名<input value={value.name} onChange={(e) => patch({ name: e.target.value })} /></label>
        <div className="field">性别
          <div className="mx-seg" role="radiogroup" aria-label="性别">
            <button type="button" className={value.gender === 'male' ? 'on' : ''} onClick={() => patch({ gender: 'male' })}>男</button>
            <button type="button" className={value.gender === 'female' ? 'on' : ''} onClick={() => patch({ gender: 'female' })}>女</button>
          </div>
        </div>
      </div>
      <SolarWhen year={value.year} month={value.month} day={value.day} hour={value.hour} minute={value.minute} onChange={patch}>
        <div className="row">
          <label className="field">年<input type="number" value={value.year} onChange={(e) => patch({ year: Number(e.target.value) })} /></label>
          <label className="field">月<input type="number" value={value.month} onChange={(e) => patch({ month: Number(e.target.value) })} /></label>
          <label className="field">日<input type="number" value={value.day} onChange={(e) => patch({ day: Number(e.target.value) })} /></label>
          <label className="field">时<input type="number" value={value.hour} onChange={(e) => patch({ hour: Number(e.target.value) })} /></label>
        </div>
      </SolarWhen>
    </fieldset>
  );
}
