import raw from '../data/strokes.json' with { type: 'json' };

const table = raw as Record<string, number>;

/** 康熙笔画。简体字若有对应繁体，取繁体笔画（万作萬、张作張）。查不到则返回 null。 */
export function kangxiStrokes(ch: string): number | null {
  const n = table[ch];
  return typeof n === 'number' ? n : null;
}

export function strokeElement(strokes: number): '木' | '火' | '土' | '金' | '水' {
  const digit = strokes % 10;
  if (digit === 1 || digit === 2) return '木';
  if (digit === 3 || digit === 4) return '火';
  if (digit === 5 || digit === 6) return '土';
  if (digit === 7 || digit === 8) return '金';
  return '水';
}
