import { useMemo, useRef, useState } from 'react';
import { ResultActions } from '../components/ResultActions.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { chartBazi, pillarLine } from '../lib/bazi.ts';
import { exportNode } from '../lib/export-png.ts';
import { matchCharts } from '../lib/match.ts';
import { SAMPLE_PROFILE, profileToBirth, type Profile } from '../lib/profile.ts';
import { readMatch } from '../lib/read-match.ts';
import { readingText } from '../lib/reading.ts';
import { SolarWhen } from '../components/SolarWhen.tsx';

function person(seed: Partial<Profile>): Profile {
  return { ...SAMPLE_PROFILE, id: 'match', ...seed };
}

export function MatchPage() {
  const [left, setLeft] = useState<Profile>(() => person({ name: '甲', gender: 'male', year: 1990, month: 5, day: 15 }));
  const [right, setRight] = useState<Profile>(() => person({ name: '乙', gender: 'female', year: 1991, month: 6, day: 1 }));
  const sheetRef = useRef<HTMLDivElement>(null);
  const result = useMemo(() => matchCharts(profileToBirth(left), profileToBirth(right)), [left, right]);
  const reading = useMemo(() => readMatch(profileToBirth(left), profileToBirth(right)), [left, right]);
  return (
    <div className="workbench">
      <div className="stack">
      <p className="note">两边都用同一套八字。分数只比较年支、日干、五行与纳音，供对照，不作婚断。</p>
      <div className="match-grid">
        <PersonForm title="甲方" value={left} onChange={setLeft} />
        <PersonForm title="乙方" value={right} onChange={setRight} />
      </div>
      </div>
      <div ref={sheetRef} className="stack" id="result">
      <div className="section-title">
        <h2 className="serif">对照</h2>
        <ResultActions
          text={`${result.total} ${result.label}\n${readingText(reading)}`}
          onExport={() => sheetRef.current && void exportNode(sheetRef.current, '揭象-合婚.png')}
        />
      </div>
      <article className="panel stack">
        <div className="match-score">
          <b className="serif">{result.total}</b>
          <div>
            <h2 className="serif">{result.label}</h2>
            <p className="muted">{pillarLine(chartBazi(profileToBirth(left)))}　／　{pillarLine(chartBazi(profileToBirth(right)))}</p>
          </div>
        </div>
        <div className="track"><span style={{ width: `${Math.max(0, Math.min(100, result.total))}%`, background: 'var(--gold)' }} /></div>
        <ul className="parts">
          {result.parts.map((item) => (
            <li key={item.name}><b>{item.name}</b><span>{item.score}</span><em>{item.detail}</em></li>
          ))}
        </ul>
      </article>
      <ReadingPanel reading={reading} />
      </div>
    </div>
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
        <label className="field">性别
          <select value={value.gender} onChange={(e) => patch({ gender: e.target.value as Profile['gender'] })}>
            <option value="male">男</option>
            <option value="female">女</option>
          </select>
        </label>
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
