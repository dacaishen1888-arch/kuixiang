import { READING_NOTE, type Reading } from '../lib/reading.ts';

export function ReadingPanel({ reading }: { reading: Reading }) {
  return (
    <section className="reading" aria-label="解读">
      <h2 className="serif">解读</h2>
      {reading.blocks.map((item) => (
        <details key={item.id} className={item.id === 'remedy' ? 'reading-block is-remedy' : 'reading-block'} open>
          <summary className="serif">{item.title}</summary>
          {item.body.map((line, index) => <p key={`${item.id}-${index}`}>{line}</p>)}
        </details>
      ))}
      <p className="reading-foot">{READING_NOTE}</p>
    </section>
  );
}
