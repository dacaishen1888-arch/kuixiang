import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { findPlace, loadPlaces, placesLoaded, searchPlaces, type Place } from '../lib/cities.ts';

export function CityField({
  cityId,
  onPick,
}: {
  cityId: string | null;
  onPick: (place: Place | null) => void;
}) {
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(() => placesLoaded().length > 0);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = findPlace(cityId);

  useEffect(() => {
    let alive = true;
    void loadPlaces().then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, [open]);

  const matches = useMemo(() => (ready ? searchPlaces(open ? text : '') : []), [ready, open, text]);

  function choose(place: Place | null) {
    onPick(place);
    setText('');
    setOpen(false);
  }

  return (
    <div className="combo" ref={box}>
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={ready ? '输入城市、拼音或首字母' : '正在载入地名…'}
        value={open ? text : (selected ? `${selected.region} · ${selected.name}` : '')}
        onFocus={() => { setOpen(true); setText(''); setActive(0); }}
        onChange={(event) => { setText(event.target.value); setOpen(true); setActive(0); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
          } else if (event.key === 'Enter') {
            event.preventDefault();
            const pick = matches[active];
            if (pick) choose(pick);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && (
        <ul className="combo-list" id={listId} role="listbox">
          <li>
            <button type="button" onClick={() => choose(null)}>不使用城市，手填经度</button>
          </li>
          {matches.map((place, index) => (
            <li key={place.id}>
              <button
                type="button"
                role="option"
                aria-selected={index === active}
                className={index === active ? 'on' : ''}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(place)}
              >
                <b>{place.name}</b>
                <span>{place.region} · {place.level}</span>
              </button>
            </li>
          ))}
          {ready && matches.length === 0 && <li className="combo-empty">没有匹配的地名</li>}
        </ul>
      )}
    </div>
  );
}
