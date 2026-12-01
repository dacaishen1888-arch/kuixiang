import { useMemo, useRef, useState } from 'react';
import { ResultActions } from '../components/ResultActions.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { exportNode } from '../lib/export-png.ts';
import { readSign } from '../lib/read-extra.ts';
import { readingText } from '../lib/reading.ts';
import { SIGNS, pairSigns, sunSign } from '../lib/zodiac.ts';

const SIGN_DAY: Record<string, [number, number]> = {
  白羊: [4, 1],
  金牛: [5, 1],
  双子: [6, 1],
  巨蟹: [7, 1],
  狮子: [8, 1],
  处女: [9, 1],
  天秤: [10, 1],
  天蝎: [11, 1],
  射手: [12, 1],
  摩羯: [1, 5],
  水瓶: [2, 1],
  双鱼: [3, 1],
};

export function ZodiacPage() {
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [day, setDay] = useState(today.getDate());
  const [other, setOther] = useState('天秤');
  const sheetRef = useRef<HTMLDivElement>(null);
  const sign = useMemo(() => sunSign(month, day), [month, day]);
  const pair = pairSigns(sign.name, other);
  const reading = useMemo(() => readSign(sign, other), [sign, other]);
  return (
    <div className="sign-layout">
      <div className="sign-grid">
        {SIGNS.map((item) => (
          <button
            key={item.name}
            className={item.name === sign.name ? 'on' : ''}
            onClick={() => {
              const sample = SIGN_DAY[item.name];
              if (!sample) return;
              setMonth(sample[0]);
              setDay(sample[1]);
            }}
          >
            <strong className="serif">{item.name}</strong>
            <span>{item.element}象 · {item.mode}</span>
          </button>
        ))}
      </div>
      <article className="panel stack" ref={sheetRef}>
        <p className="note">只按公历生日取太阳星座。月亮与上升需要出生时刻和地点，这里不推算。</p>
        <div className="row">
          <label className="field">月<input type="number" min={1} max={12} value={month} onChange={(e) => setMonth(Number(e.target.value))} /></label>
          <label className="field">日<input type="number" min={1} max={31} value={day} onChange={(e) => setDay(Number(e.target.value))} /></label>
          <label className="field">对照
            <select value={other} onChange={(e) => setOther(e.target.value)}>
              {SIGNS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </label>
        </div>
        <h2 className="serif sign-name">{sign.name}</h2>
        <p>{sign.element}象 · {sign.mode}</p>
        <p>{sign.traits}</p>
        <p className="note">与{other}：{pair.score}。{pair.text}</p>
        <ResultActions
          text={`${sign.name}\n${readingText(reading)}`}
          onExport={() => sheetRef.current && void exportNode(sheetRef.current, `揆象-星座-${sign.name}.png`)}
        />
        <ReadingPanel reading={reading} />
      </article>
    </div>
  );
}
