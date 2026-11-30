import { useMemo, useState } from 'react';
import { SIGNS, pairSigns, sunSign } from '../lib/zodiac.ts';

export function ZodiacPage() {
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [day, setDay] = useState(today.getDate());
  const [other, setOther] = useState('天秤');
  const sign = useMemo(() => sunSign(month, day), [month, day]);
  const pair = pairSigns(sign.name, other);
  return (
    <div className="page stack">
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
      <article className="panel stack">
        <h2 className="serif">{sign.name}</h2>
        <p>{sign.element}象 · {sign.mode}</p>
        <p>{sign.traits}</p>
        <p className="note">与{other}：{pair.score}。{pair.text}</p>
      </article>
    </div>
  );
}
