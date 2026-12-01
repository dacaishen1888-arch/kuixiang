import { chartFromLines, type LiuYaoChart } from './liuyao.ts';
import { kangxiStrokes } from './strokes.ts';
import { block, type Reading } from './reading.ts';

const ORDER = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
const EL: Record<string, string> = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
const BITS: Record<string, string> = { 乾: '111', 兑: '110', 离: '101', 震: '100', 巽: '011', 坎: '010', 艮: '001', 坤: '000' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export type MeiHua = LiuYaoChart & { lower: string; upper: string; moving: number; body: string; use: string; relation: string };

function tri(n: number): string {
  const v = ((n % 8) + 8) % 8;
  return ORDER[v === 0 ? 7 : v - 1] ?? '坤';
}

function build(lower: string, upper: string, moving: number, dayStem = '甲'): MeiHua {
  const move = ((moving - 1) % 6) + 1;
  const bits = (BITS[lower] ?? '000') + (BITS[upper] ?? '000');
  const values = bits.split('').map((bit, index) => {
    const yang = bit === '1';
    if (index + 1 === move) return (yang ? 9 : 6) as 6 | 7 | 8 | 9;
    return (yang ? 7 : 8) as 6 | 7 | 8 | 9;
  });
  const chart = chartFromLines(values, dayStem);
  const body = move <= 3 ? upper : lower;
  const use = move <= 3 ? lower : upper;
  const be = EL[body] ?? '土';
  const ue = EL[use] ?? '土';
  let relation = '体用比和';
  if (SHENG[be] === ue) relation = '体生用，泄';
  else if (SHENG[ue] === be) relation = '用生体，得生';
  else if (KE[be] === ue) relation = '体克用，我克';
  else if (KE[ue] === be) relation = '用克体，受克';
  return { ...chart, lower, upper, moving: move, body, use, relation };
}

export function castByTime(year: number, month: number, day: number, hour: number): MeiHua {
  const shi = hour === 23 ? 1 : Math.floor((hour + 1) / 2) + 1;
  const upper = tri(year + month + day);
  const lower = tri(year + month + day + shi);
  const moving = ((year + month + day + shi) % 6) || 6;
  return build(lower, upper, moving);
}

export function castByNumbers(a: number, b: number): MeiHua {
  return build(tri(a), tri(b), ((a + b) % 6) || 6);
}

export function castByText(text: string): MeiHua | null {
  const chars = [...text].filter((ch) => kangxiStrokes(ch));
  if (!chars.length) return null;
  const total = chars.reduce((sum, ch) => sum + (kangxiStrokes(ch) ?? 0), 0);
  const mid = Math.ceil(chars.length / 2);
  const left = chars.slice(0, mid).reduce((sum, ch) => sum + (kangxiStrokes(ch) ?? 0), 0);
  return build(tri(left), tri(total - left || total), (total % 6) || 6);
}

const ZHI = '子丑寅卯辰巳午未申酉戌亥';

function seasonNote(): string {
  const month = new Date().getMonth() + 1;
  if (month >= 2 && month <= 4) return '节令近春，木气较旺。体用里属木的一方更显，这只是当令的加减，不是定论。';
  if (month >= 5 && month <= 7) return '节令近夏，火气较旺。体用里属火的一方更显，这只是当令的加减，不是定论。';
  if (month >= 8 && month <= 10) return '节令近秋，金气较旺。体用里属金的一方更显，这只是当令的加减，不是定论。';
  return '节令近冬，水气较旺，四季之土仍在辰戌丑未。这只是当令的加减，不是定论。';
}

export function readMei(chart: MeiHua): Reading {
  const due = ZHI[(chart.moving + 2) % 12];
  const good = chart.relation.includes('得生') || chart.relation.includes('我克') || chart.relation.includes('比和');
  return {
    blocks: [
      block('gua', '本互变', [
        `下${chart.lower}上${chart.upper}，动爻在第 ${chart.moving} 爻。本卦${chart.original.name}，互卦${chart.mutual.name}，变卦${chart.changed.name}。`,
        `体卦${chart.body}，用卦${chart.use}。${chart.relation}。`,
      ]),
      block('verdict', '五行生克', [
        good ? '体方得生、比和或克用，事情可以推进，仍要看变卦是否回头克体。' : '用克体或体去生用，先保存力量，不把全部押在这一步。',
        seasonNote(),
        `卦辞：${chart.original.judgment}`,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：体卦${chart.body}、用卦${chart.use}，关系是${chart.relation}，所以${good ? '体方占上风' : '体方先受损耗'}。怎么做：${good ? '今天完成一件小事' : '先休息，不把全部押上'}。颜色和方位按体卦五行来，不必另找仪式。`,
        `应期看动爻之后的地支「${due}」，对应含该支的月份或时辰，只是提示。`,
      ]),
    ],
  };
}
