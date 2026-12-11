import { useEffect, useMemo, useRef, useState } from 'react';
import { CityField } from '../components/CityField.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { exportNode } from '../lib/export-png.ts';
import { generateNames, nameAdvice, scoreName, type NameScore } from '../lib/naming.ts';
import { profileToBirth } from '../lib/profile.ts';
import { kangxiStrokes } from '../lib/strokes.ts';
import { useProfiles } from '../state.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { readNaming } from '../lib/read-extra.ts';
import { readingText } from '../lib/reading.ts';
import { scrollToResult } from '../lib/viewport.ts';
import './naming.css';

function ScoreBlock({ score }: { score: NameScore }) {
  return (
    <div>
      <div className="section-title">
        <h2 className="serif">{score.full}</h2>
        <span className="score">{score.total} · {score.label}</span>
      </div>
      <p className="note">笔画 {score.strokes.join(' / ')} · 名字五行 {score.wuxingText} · {score.tones} · {score.rhythm}</p>
      <table className="table">
        <thead><tr><th>格</th><th>数</th><th>五行</th><th>数理</th></tr></thead>
        <tbody>
          {score.ge.map((item) => (
            <tr key={item.name}>
              <td>{item.name}</td>
              <td>{item.value}{item.value !== item.reduced ? ` → ${item.reduced}` : ''}</td>
              <td className={`el-${item.element}`}>{item.element}</td>
              <td>{item.level} {item.gloss}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">三才 {score.sancai}。分数来自五格 {score.parts.wuge}、三才 {score.parts.sancai}、五行 {score.parts.wuxing}、音律 {score.parts.rhythm}，满分为 100。</p>
      {score.missing.length > 0 && <p className="error">有字不在笔画表里，请在下面改笔画后再看分数。</p>}
    </div>
  );
}

const FAV_KEY = 'kuixiang.fav-names.v1';
const STYLES = ['国风雅韵', '诗意清新', '温润大气', '简洁现代', '沉稳端方', '灵动独特'] as const;
const MODES = [
  { id: 'newborn', title: '新生儿起名', sub: '传世吉名' },
  { id: 'adult', title: '成人改名', sub: '转运定制' },
  { id: 'shop', title: '企业起名', sub: '商标品牌定制' },
  { id: 'handle', title: '星运网名', sub: '专属IP定制' },
] as const;
const STYLE_EL: Record<string, string[]> = {
  诗意清新: ['木', '水'],
  温润大气: ['土', '水'],
  沉稳端方: ['金', '土'],
  灵动独特: ['火', '木'],
};

function sixDims(manual: NameScore | null, advice: { favored: string[] } | null): Array<[string, string]> {
  return [
    ['五格', manual ? String(manual.parts.wuge) : '待起名'],
    ['三才', manual ? String(manual.parts.sancai) : '待起名'],
    ['五行', manual ? String(manual.parts.wuxing) : '待起名'],
    ['音律', manual ? String(manual.parts.rhythm) : '待起名'],
    ['喜用', advice ? advice.favored.join('') || '—' : '待起名'],
    ['笔画', manual ? manual.strokes.join('/') : '待起名'],
  ];
}

export function NamingPage() {
  const { draft, patchDraft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'newborn' | 'adult' | 'shop' | 'handle'>('newborn');
  const [length, setLength] = useState<2 | 3 | 4>(2);
  const [sex, setSex] = useState<'female' | 'male' | 'neutral'>(draft.gender === 'female' ? 'female' : 'male');
  const [style, setStyle] = useState('国风雅韵');
  const [expect, setExpect] = useState('');
  const [hourLoose, setHourLoose] = useState(false);
  const [given, setGiven] = useState('清和');
  const [results, setResults] = useState<NameScore[]>([]);
  const [overrides, setOverrides] = useState<number[]>([]);
  const [favs, setFavs] = useState<{ surname: string; given: string }[]>([]);
  const [generation, setGeneration] = useState('');
  const [taboo, setTaboo] = useState('');
  const [brand, setBrand] = useState('');
  const [industry, setIndustry] = useState('');
  const [keep, setKeep] = useState('');
  const [embed, setEmbed] = useState('');
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FAV_KEY) ?? '[]') as { surname: string; given: string }[];
      if (Array.isArray(saved)) setFavs(saved);
    } catch { /* 空收藏 */ }
  }, []);
  function toggleFav(surname: string, name: string) {
    setFavs((prev) => {
      const exists = prev.some((item) => item.surname === surname && item.given === name);
      const next = exists ? prev.filter((item) => !(item.surname === surname && item.given === name)) : [...prev, { surname, given: name }].slice(-12);
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      return next;
    });
  }
  const advice = useMemo(() => {
    try {
      const birth = profileToBirth(hourLoose ? { ...draft, hour: 12, minute: 0 } : draft);
      return { data: nameAdvice(birth), error: '' };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : '八字未算出' };
    }
  }, [draft, hourLoose]);
  const manual = useMemo(() => {
    if (!draft.surname || !given) return null;
    const chars = [...`${draft.surname}${given}`];
    const strokeOverride = chars.map((ch, index) => overrides[index] || kangxiStrokes(ch) || 0);
    return scoreName(draft.surname, given, advice.data?.favored ?? [], advice.data?.avoid ?? [], strokeOverride);
  }, [draft.surname, given, advice.data, overrides]);

  function runNames() {
    if (!advice.data || !draft.surname) return;
    const genders: Array<'male' | 'female'> = sex === 'neutral' ? ['female', 'male'] : [sex];
    const base = genders.flatMap((gender) => generateNames(draft.surname, gender, 2, advice.data!.favored, advice.data!.avoid, 16));
    const pool = [...new Set(base.flatMap((item) => [...item.given]))];
    let next = base;
    if (length > 2) {
      const grown: NameScore[] = [];
      for (const item of base.slice(0, 8)) {
        for (const extra of pool.slice(0, 6)) {
          if ([...item.given].includes(extra)) continue;
          const given3 = item.given + extra;
          grown.push(scoreName(draft.surname, length === 3 ? given3 : `${given3}${pool.find((ch) => ch !== extra && ![...given3].includes(ch)) ?? ''}`, advice.data!.favored, advice.data!.avoid));
        }
      }
      next = grown.filter((item) => [...item.given].length === length && item.missing.length === 0);
    }
    const want = STYLE_EL[style];
    if (want) next = next.filter((item) => want.some((el) => item.wuxingText.includes(el)));
    const blocked = [...taboo];
    const must = mode === 'newborn' ? generation : mode === 'adult' ? keep : mode === 'handle' ? embed : '';
    next = next.filter((item) => (!must || item.given.includes(must)) && blocked.every((char) => !item.full.includes(char)));
    next.sort((a, b) => b.total - a.total);
    if (mode === 'shop' && brand.length >= 2) {
      const custom = scoreName(brand.slice(0, 1), brand.slice(1), advice.data.favored, advice.data.avoid);
      next = [custom, ...next.filter((item) => item.full !== custom.full)];
    }
    setResults(next.slice(0, 12));
    scrollToResult();
  }

  const namingForm = (
          <form className="naming-form stack" onSubmit={(event) => { event.preventDefault(); runNames(); }}>
            <label className="field">姓氏
              <input required value={draft.surname} maxLength={2} placeholder="必填" onChange={(event) => patchDraft({ surname: event.target.value })} />
            </label>
            {!draft.surname && <p className="error">姓氏必填，未填不会起名。</p>}
            <div className="seg" role="radiogroup" aria-label="性别">
              {(['female', 'male', 'neutral'] as const).map((item) => (
                <button key={item} type="button" className={sex === item ? 'on' : ''} onClick={() => { setSex(item); if (item !== 'neutral') patchDraft({ gender: item }); }}>{item === 'female' ? '女' : item === 'male' ? '男' : '中性'}</button>
              ))}
            </div>
            <div className="name-when">
              <label className="field">出生年<input type="number" value={draft.year} onChange={(event) => patchDraft({ year: Number(event.target.value) })} /></label>
              <label className="field">月<input type="number" value={draft.month} onChange={(event) => patchDraft({ month: Number(event.target.value) })} /></label>
              <label className="field">日<input type="number" value={draft.day} onChange={(event) => patchDraft({ day: Number(event.target.value) })} /></label>
              <label className="field">时<input type="number" value={draft.hour} onChange={(event) => patchDraft({ hour: Number(event.target.value) })} /></label>
              <label className="field">分<input type="number" value={draft.minute} onChange={(event) => patchDraft({ minute: Number(event.target.value) })} /></label>
              <label className="field">地点<CityField cityId={draft.cityId} onPick={(place) => patchDraft({ cityId: place?.id ?? null, longitude: place?.longitude ?? draft.longitude })} /></label>
            </div>
            <label className="check"><input type="checkbox" checked={hourLoose} onChange={(event) => setHourLoose(event.target.checked)} />时辰不确定，按午时起名</label>
            {mode === 'newborn' && (
              <div className="row">
                <label className="field">辈分字<input value={generation} maxLength={1} onChange={(event) => setGeneration(event.target.value)} /></label>
                <label className="field">忌用字<input value={taboo} maxLength={4} onChange={(event) => setTaboo(event.target.value)} /></label>
              </div>
            )}
            {mode === 'adult' && (
              <div className="row">
                <label className="field">想留下的字<input value={keep} maxLength={1} onChange={(event) => setKeep(event.target.value)} /></label>
                <label className="field">忌用字<input value={taboo} maxLength={4} onChange={(event) => setTaboo(event.target.value)} /></label>
              </div>
            )}
            {mode === 'shop' && (
              <div className="row">
                <label className="field">行业<input value={industry} maxLength={8} onChange={(event) => setIndustry(event.target.value)} /></label>
                <label className="field">字号<input value={brand} maxLength={4} onChange={(event) => setBrand(event.target.value)} /></label>
              </div>
            )}
            {mode === 'handle' && <label className="field">想嵌入的字<input value={embed} maxLength={1} onChange={(event) => setEmbed(event.target.value)} /></label>}
            <div className="seg" role="radiogroup" aria-label="名字字数">
              {([2, 3, 4] as const).map((item) => (
                <button key={item} type="button" className={length === item ? 'on' : ''} onClick={() => setLength(item)}>{item} 字</button>
              ))}
            </div>
            <div className="style-pills">
              {STYLES.map((item) => (
                <button key={item} type="button" className={style === item ? 'on' : ''} onClick={() => setStyle(item)}>{item}</button>
              ))}
            </div>
            <label className="field">补充期待
              <textarea rows={3} maxLength={80} value={expect} placeholder="例如 想要清、安" onChange={(event) => setExpect(event.target.value)} />
            </label>
            <button className="btn gold" type="submit" disabled={!draft.surname || !advice.data}>立即起名</button>
          </form>
  );
  return (
    <div className="pg-naming">
      <div className="nav" aria-hidden="true" />
      <header className="ph">
        <div className="bc">首页 · <b>起名</b></div>
        <div className="tt"><h1>起名</h1><div className="seal">名</div></div>
        <div className="sub">字有出处 · 音有清韵 · 名有所寓</div>
        <div className="rule"><i /><s /><i /></div>
      </header>
      <main className="wrap">
        <p className="naming-pitch">字有出处 · 音有清韵 · 名有所寓</p>
        <section className="panel naming-fold">
          <div className="naming-stage" role="tablist" aria-label="起名类别">
            {MODES.map((item) => {
              const open = mode === item.id;
              return <div key={item.id} className={`scroll-pane ${open ? 'is-open' : ''}`} data-open={open ? 1 : 0}>
                <button type="button" className={open ? 'scroll-edge on' : 'scroll-edge'} aria-expanded={open} onClick={() => setMode(item.id)}><b>{item.title}</b><small>{item.sub}</small></button>
                {open && namingForm}
              </div>;
            })}
          </div>
        </section>
      <section className="six-dims" aria-label="六维度综合筛选">
        {sixDims(manual, advice.data).map(([label, value]) => (
          <article key={label}><b>{label}</b><span>{value}</span></article>
        ))}
      </section>
      <p className="note">六维来自五格、三才、五行、音律和这张盘的喜用、笔画。{expect ? `补充期待：${expect}。` : ''}风格「{style}」只在已算出的名字里筛选五行。</p>
      <div className="stack" id="result" ref={ref}>
        {advice.error && <div className="error">{advice.error}</div>}
        <div className="naming-pair">
        {advice.data && (
          <section className="panel">
            <h2 className="serif">{advice.data.dayMaster} · {advice.data.label}</h2>
            <p>喜用 {advice.data.favored.join('、')}。忌 {advice.data.avoid.join('、')}。</p>
            <p className="note">{advice.data.note}</p>
          </section>
        )}
        <section className="panel">
          <div className="section-title">
            <h2 className="serif">候选</h2>
            <ResultActions
              text={`${results.slice(0, 8).map((item) => `${item.full} ${item.total} ${item.wuxingText} 笔画${item.strokes.join('/')}`).join('\n')}${advice.data ? `\n\n${readingText(readNaming(advice.data, manual))}` : ''}`}
              onExport={() => ref.current && void exportNode(ref.current, `揆象-起名-${draft.surname}.png`)}
            />
          </div>
          {results.length === 0 && <p className="note">按下生成后，这里列出分数较高的名字。</p>}
          <div className="names">
            {results.map((item) => (
              <div key={item.full} className="name-card">
                <button className="grow" onClick={() => { setGiven(item.given); setOverrides([]); }}>
                  <strong className="serif">{item.full}</strong>
                  <div className="score">{item.total} {item.label}</div>
                  <div className="note">五行 {item.wuxingText} · 笔画 {item.strokes.join('/')}</div>
                  <div className="note">{item.sancai}</div>
                </button>
                <button className="btn ghost" onClick={() => toggleFav(item.surname, item.given)}>
                  {favs.some((fav) => fav.surname === item.surname && fav.given === item.given) ? '已藏' : '收藏'}
                </button>
              </div>
            ))}
          </div>
        </section>
        </div>
        {favs.length > 0 && advice.data && (
          <section className="panel">
            <h2 className="serif">收藏对比</h2>
            <div className="compare">
              {favs.slice(0, 3).map((fav) => {
                const scored = scoreName(fav.surname, fav.given, advice.data?.favored ?? [], advice.data?.avoid ?? []);
                return (
                  <div key={fav.surname + fav.given}>
                    <strong className="serif">{scored.full}</strong>
                    <div className="score">{scored.total}</div>
                    <p className="note">五行 {scored.wuxingText} · {scored.ge.map((item) => `${item.name}${item.reduced}${item.level}`).join(' ')}</p>
                    <button className="btn ghost" onClick={() => toggleFav(fav.surname, fav.given)}>移出</button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
        <section className="panel">
          <div className="section-title">
            <h2 className="serif">给一个名字打分</h2>
            {manual && <button className="btn ghost" onClick={() => toggleFav(draft.surname, given)}>收藏此名</button>}
          </div>
          <div className="form-grid">
            <label className="field">名（不含姓）
              <input value={given} maxLength={2} onChange={(e) => { setGiven(e.target.value.trim()); setOverrides([]); }} />
            </label>
          </div>
          {manual && (
            <>
              <div className="form-grid mt-sm">
                {[...manual.full].map((ch, index) => (
                  <label className="field" key={`${ch}${index}`}>
                    {ch} 笔画
                    <input
                      type="number"
                      min={1}
                      value={overrides[index] || manual.strokes[index] || ''}
                      onChange={(e) => {
                        const next = [...(manual.strokes)];
                        overrides.forEach((n, i) => { if (n) next[i] = n; });
                        next[index] = Number(e.target.value);
                        setOverrides(next);
                      }}
                    />
                  </label>
                ))}
              </div>
              <ScoreBlock score={manual} />
            </>
          )}
          <p className="note">简体按对应繁体计入康熙笔画，例如张作張 11 画、华作華 14 画。表内没有的字可以手改笔画。五格外格用天格加地格减人格。</p>
          {advice.data && <ReadingPanel reading={readNaming(advice.data, manual)} />}
        </section>
      </div>

      </main>
      <footer className="foot"><span>揆象 · 愿看名的人，心有所安</span><span>本地推算 · 数据不上</span><span>内容仅供文化参考</span></footer>
    </div>
  );
}
