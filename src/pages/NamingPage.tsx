import { useEffect, useMemo, useRef, useState } from 'react';
import { BirthForm } from '../components/BirthForm.tsx';
import { ResultActions } from '../components/ResultActions.tsx';
import { exportNode } from '../lib/export-png.ts';
import { generateNames, nameAdvice, scoreName, type NameScore } from '../lib/naming.ts';
import { profileToBirth } from '../lib/profile.ts';
import { kangxiStrokes } from '../lib/strokes.ts';
import { useProfiles } from '../state.tsx';
import { BrandCaption } from '../components/Logo.tsx';
import { ReadingPanel } from '../components/ReadingPanel.tsx';
import { readNaming } from '../lib/read-extra.ts';
import { readingText } from '../lib/reading.ts';
import { scrollToResult } from '../lib/viewport.ts';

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

export function NamingPage() {
  const { draft, patchDraft } = useProfiles();
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'newborn' | 'adult' | 'shop' | 'handle'>('newborn');
  const [length, setLength] = useState<1 | 2>(2);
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
      return { data: nameAdvice(profileToBirth(draft)), error: '' };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : '八字未算出' };
    }
  }, [draft]);
  const manual = useMemo(() => {
    if (!draft.surname || !given) return null;
    const chars = [...`${draft.surname}${given}`];
    const strokeOverride = chars.map((ch, index) => overrides[index] || kangxiStrokes(ch) || 0);
    return scoreName(draft.surname, given, advice.data?.favored ?? [], advice.data?.avoid ?? [], strokeOverride);
  }, [draft.surname, given, advice.data, overrides]);

  return (
    <div className="naming-studio">
      <p className="naming-pitch">字有出处 · 音有清韵 · 名有所寓</p>
      <aside className="panel stack no-print">
        <BirthForm value={draft} onChange={patchDraft} />
        <div className="name-scrolls" role="tablist" aria-label="起名分类">
          {([
            ['newborn', '新生儿起名'],
            ['adult', '成人改名'],
            ['shop', '企业起名'],
            ['handle', '星运网名'],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" className={mode === id ? 'on' : ''} onClick={() => { setMode(id); setLength(id === 'adult' ? 1 : 2); }}>{label}</button>
          ))}
        </div>
        {mode === 'newborn' && (
          <fieldset className="stack name-form">
            <legend className="serif">新生儿起名</legend>
            <label className="field">辈分字<input value={generation} maxLength={1} onChange={(event) => setGeneration(event.target.value)} /></label>
            <label className="field">忌用字<input value={taboo} maxLength={4} onChange={(event) => setTaboo(event.target.value)} /></label>
            <p className="note">姓、性别和生辰用上面的命例。候选必须带上辈分字，并避开忌用字。</p>
          </fieldset>
        )}
        {mode === 'adult' && (
          <fieldset className="stack name-form">
            <legend className="serif">成人改名</legend>
            <label className="field">现在的名字<input value={given} maxLength={4} onChange={(event) => setGiven(event.target.value)} /></label>
            <label className="field">想留下的字<input value={keep} maxLength={1} onChange={(event) => setKeep(event.target.value)} /></label>
            <label className="field">忌用字<input value={taboo} maxLength={4} onChange={(event) => setTaboo(event.target.value)} /></label>
          </fieldset>
        )}
        {mode === 'shop' && (
          <fieldset className="stack name-form">
            <legend className="serif">企业起名</legend>
            <label className="field">行业<input value={industry} maxLength={8} onChange={(event) => setIndustry(event.target.value)} /></label>
            <label className="field">字号或商标<input value={brand} maxLength={4} onChange={(event) => setBrand(event.target.value)} /></label>
            <p className="note">{industry ? `${industry}的字号仍按笔画和喜用五行打分。` : '商号看笔画和五行，不另做一套数理。'}</p>
          </fieldset>
        )}
        {mode === 'handle' && (
          <fieldset className="stack name-form">
            <legend className="serif">星运网名</legend>
            <label className="field">想嵌入的字<input value={embed} maxLength={1} onChange={(event) => setEmbed(event.target.value)} /></label>
            <p className="note">网名沿用同一套音律和五格。对照时可以把姓拿掉。</p>
          </fieldset>
        )}
        <label className="field">
          名字字数
          <select value={length} onChange={(e) => setLength(Number(e.target.value) as 1 | 2)}>
            <option value={2}>双名</option>
            <option value={1}>单名</option>
          </select>
        </label>
        <button
          className="btn"
          disabled={!draft.surname}
          onClick={() => {
            if (!advice.data) return;
            const generated = generateNames(draft.surname || brand.slice(0, 1) || '名', draft.gender, length, advice.data.favored, advice.data.avoid);
            const blocked = [...taboo];
            const must = mode === 'newborn' ? generation : mode === 'adult' ? keep : mode === 'handle' ? embed : '';
            const next = generated.filter((item) => (
              (!must || item.given.includes(must))
              && blocked.every((char) => !item.full.includes(char))
            ));
            if (mode === 'shop' && brand.length >= 2) {
              const custom = scoreName(brand.slice(0, 1), brand.slice(1), advice.data.favored, advice.data.avoid);
              setResults([custom, ...next.filter((item) => item.full !== custom.full)]);
            } else {
              setResults(next);
            }
            scrollToResult();
          }}
        >
          生成候选
        </button>
        <p className="note">
          {mode === 'newborn' && '给孩子起名，默认双名，仍按命主喜用五行取字。'}
          {mode === 'adult' && '成人改名默认单名，字数可以再改。分数算法与新生儿相同。'}
          {mode === 'shop' && '商号看笔画和五行，不另做一套数理。'}
          {mode === 'handle' && '网名沿用同一套音律和五格，方便和本名对照。'}
          字库是常用字，不是全部汉字。
        </p>
      </aside>
      <div className="stack" id="result" ref={ref}>
        {advice.error && <div className="error">{advice.error}</div>}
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
          <BrandCaption kicker="起名" detail={draft.surname || '未填姓'} />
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
    </div>
  );
}
