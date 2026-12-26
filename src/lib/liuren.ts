import { block, type Reading } from './reading.ts';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const EL: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const YANG = new Set(['子', '寅', '辰', '午', '申', '戌']);
const LODGE: Record<string, string> = { 甲: '寅', 乙: '辰', 丙: '巳', 丁: '未', 戊: '巳', 己: '未', 庚: '申', 辛: '戌', 壬: '亥', 癸: '丑' };
const HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const XING: Record<string, string> = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };
const EIGHT = new Set(['甲寅', '庚申', '丁未', '己未', '癸丑', '壬子', '丙午', '辛酉']);
const GENERALS = ['贵人', '螣蛇', '朱雀', '六合', '勾陈', '青龙', '天空', '白虎', '太常', '玄武', '太阴', '天后'];
const NOBLE: Record<string, [string, string]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
};
const DAY_HOURS = new Set(['卯', '辰', '巳', '午', '未', '申']);

export type Lesson = { lower: string; upper: string; ke: '贼' | '克' | '' };
export type Transmit = { name: string; branches: [string, string, string]; note: string };

function idx(z: string): number { return ZHI.indexOf(z); }
function at(i: number): string { return ZHI[(i % 12 + 12) % 12] ?? '子'; }
function controls(a: string, b: string): boolean { return KE[EL[a] ?? '土'] === (EL[b] ?? '土'); }

/** 月将加时。返回各地盘支上的天盘支。 */
export function heavenPlate(general: string, hour: string): Record<string, string> {
  const shift = idx(general) - idx(hour);
  const plate: Record<string, string> = {};
  for (let i = 0; i < 12; i++) plate[at(i)] = at(i + shift);
  return plate;
}

export function earthOf(plate: Record<string, string>, heaven: string): string {
  return Object.entries(plate).find(([, upper]) => upper === heaven)?.[0] ?? heaven;
}

export function lessonsOf(dayStem: string, dayBranch: string, plate: Record<string, string>): Lesson[] {
  const stemHouse = LODGE[dayStem] ?? '寅';
  const pairs: [string, string][] = [];
  const a = plate[stemHouse] ?? stemHouse;
  const b = plate[a] ?? a;
  const c = plate[dayBranch] ?? dayBranch;
  const d = plate[c] ?? c;
  pairs.push([stemHouse, a], [a, b], [dayBranch, c], [c, d]);
  return pairs.map(([lower, upper]) => ({
    lower,
    upper,
    ke: controls(lower, upper) ? '贼' : controls(upper, lower) ? '克' : '',
  }));
}

function sameAsDay(dayStem: string, branch: string): boolean {
  const dayYang = '甲丙戊庚壬'.includes(dayStem);
  return YANG.has(branch) === dayYang;
}

function forward(from: string, to: string): string[] {
  const out: string[] = [];
  let i = idx(from);
  const end = idx(to);
  for (let n = 0; n < 12; n++) {
    out.push(at(i));
    if (i === end) break;
    i = (i + 1) % 12;
  }
  return out;
}

function harmDepth(lower: string, upper: string): number {
  return forward(lower, upper).filter((z) => controls(z, upper)).length;
}

function rankMeng(z: string): number {
  if ('寅申巳亥'.includes(z)) return 3;
  if ('子午卯酉'.includes(z)) return 2;
  return 1;
}

function chain(plate: Record<string, string>, first: string): [string, string, string] {
  const mid = plate[first] ?? first;
  const end = plate[mid] ?? mid;
  return [first, mid, end];
}

export function transmit(dayStem: string, dayBranch: string, plate: Record<string, string>): Transmit {
  const lessons = lessonsOf(dayStem, dayBranch, plate);
  const fan = Object.entries(plate).every(([earth, heaven]) => idx(heaven) === (idx(earth) + 6) % 12);
  if (fan) {
    const first = lessons.find((item) => item.ke)?.upper ?? at(idx(dayBranch) + 6);
    return { name: '反吟', branches: chain(plate, first), note: '天地盘对冲。有克取克，无克取支冲。' };
  }
  const zei = lessons.filter((item) => item.ke === '贼');
  const ke = lessons.filter((item) => item.ke === '克');
  const pool = zei.length ? zei : ke;
  const kind = zei.length ? '贼克' : ke.length ? '克' : '';
  if (pool.length === 1) {
    const first = pool[0]?.upper ?? dayBranch;
    return { name: kind === '贼克' ? '贼克' : '元首', branches: chain(plate, first), note: '四课之中只此一克，取为初传。' };
  }
  if (pool.length > 1) {
    const matched = pool.filter((item) => sameAsDay(dayStem, item.upper));
    if (matched.length === 1) {
      return { name: '比用', branches: chain(plate, matched[0]?.upper ?? dayBranch), note: '多克取与日干阴阳相同的上神。' };
    }
    const candidates = matched.length ? matched : pool;
    const ranked = [...candidates].sort((a, b) => harmDepth(b.lower, b.upper) - harmDepth(a.lower, a.upper) || rankMeng(b.upper) - rankMeng(a.upper));
    const top = ranked[0];
    const tie = ranked[1] && harmDepth(ranked[1].lower, ranked[1].upper) === harmDepth(top?.lower ?? '', top?.upper ?? '');
    if (!tie && top) return { name: '涉害', branches: chain(plate, top.upper), note: '涉害深者发用，孟先于仲，仲先于季。' };
    const pick = '甲丙戊庚壬'.includes(dayStem) ? lessons[0]?.upper : lessons[2]?.upper;
    return { name: '涉害', branches: chain(plate, pick ?? dayBranch), note: '涉害相同，阳日取干上，阴日取支上。' };
  }
  const fixed = Object.entries(plate).every(([earth, heaven]) => earth === heaven);
  if (fixed) {
    const start = '甲丙戊庚壬'.includes(dayStem) ? (LODGE[dayStem] ?? dayBranch) : (XING[dayBranch] ?? dayBranch);
    const mid = XING[start] ?? start;
    const end = XING[mid] === mid ? at(idx(mid) + 6) : (XING[mid] ?? mid);
    return { name: '伏吟', branches: [start, mid, end], note: '天地盘同位。阳日自干上起，阴日自支刑起。' };
  }
  const uppers = [lessons[0], lessons[2]].filter(Boolean) as Lesson[];
  const hao = uppers.filter((item) => controls(item.upper, dayBranch) || controls(item.upper, LODGE[dayStem] ?? '寅'));
  const dan = uppers.filter((item) => controls(LODGE[dayStem] ?? '寅', item.upper));
  const remote = hao.length ? hao : dan;
  if (remote.length === 1) return { name: hao.length ? '蒿矢' : '弹射', branches: chain(plate, remote[0]?.upper ?? dayBranch), note: '无课内克，取遥克。先蒿矢，后弹射。' };
  if (remote.length > 1) {
    const matched = remote.filter((item) => sameAsDay(dayStem, item.upper));
    const first = (matched[0] ?? remote[0])?.upper ?? dayBranch;
    return { name: '遥克', branches: chain(plate, first), note: '遥克有二，比用取一。' };
  }
  const unique = new Set(lessons.map((item) => `${item.lower}${item.upper}`));
  if (EIGHT.has(dayStem + dayBranch)) {
    const base = lessons[0]?.upper ?? dayBranch;
    const dir = '甲丙戊庚壬'.includes(dayStem) ? 3 : -3;
    const first = plate[at(idx(base) + dir)] ?? base;
    return { name: '八专', branches: [first, base, base], note: '八专无克。阳日干上顺三位，阴日逆三位。' };
  }
  if (unique.size < 4) {
    const stem = HE[dayStem] ?? dayStem;
    const first = '甲丙戊庚壬'.includes(dayStem)
      ? (plate[LODGE[stem] ?? '寅'] ?? dayBranch)
      : (plate[at(idx(dayBranch) - 4)] ?? dayBranch);
    const rest = '甲丙戊庚壬'.includes(dayStem) ? (lessons[0]?.upper ?? first) : (lessons[2]?.upper ?? first);
    return { name: '别责', branches: [first, rest, rest], note: '四课不备又无克。阳日取干合上神，阴日取支逆四位。' };
  }
  const yang = '甲丙戊庚壬'.includes(dayStem);
  const first = yang ? (plate['酉'] ?? '酉') : earthOf(plate, '酉');
  const mid = yang ? (lessons[2]?.upper ?? dayBranch) : (lessons[0]?.upper ?? dayBranch);
  const end = yang ? (lessons[0]?.upper ?? dayBranch) : (lessons[2]?.upper ?? dayBranch);
  return { name: '昂星', branches: [first, mid, end], note: yang ? '阳日取酉上神为初传。' : '阴日取酉下神为初传。' };
}

/** 十二天将。昼贵顺布，夜贵逆布。键是天盘地支。 */
export function skyGenerals(dayStem: string, hourBranch: string): Record<string, string> {
  const day = DAY_HOURS.has(hourBranch);
  const start = NOBLE[dayStem]?.[day ? 0 : 1] ?? '丑';
  const dir = day ? 1 : -1;
  const map: Record<string, string> = {};
  for (let i = 0; i < 12; i++) map[at(idx(start) + dir * i)] = GENERALS[i] ?? '贵人';
  return map;
}

export function monthGeneral(monthBranch: string): string {
  const map: Record<string, string> = { 寅: '亥', 卯: '戌', 辰: '酉', 巳: '申', 午: '未', 未: '午', 申: '巳', 酉: '辰', 戌: '卯', 亥: '寅', 子: '丑', 丑: '子' };
  return map[monthBranch] ?? '亥';
}

export function castLiuren(dayStem: string, dayBranch: string, monthBranch: string, hourBranch: string) {
  const general = monthGeneral(monthBranch);
  const plate = heavenPlate(general, hourBranch);
  return {
    dayStem,
    dayBranch,
    hourBranch,
    general,
    plate,
    lessons: lessonsOf(dayStem, dayBranch, plate),
    transmit: transmit(dayStem, dayBranch, plate),
    generals: skyGenerals(dayStem, hourBranch),
  };
}

export function readLiuren(chart: ReturnType<typeof castLiuren>): Reading {
  const [a, b, c] = chart.transmit.branches;
  return {
    blocks: [
      block('course', '课体', [
        `月将${chart.general}。课体${chart.transmit.name}。初${a}、中${b}、末${c}。`,
        chart.transmit.note,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：课体是${chart.transmit.name}，三传${a}、${b}、${c}，开头中段落点都写在这三支上。怎么做：先做初传${a}对应的一件事，末传${c}留到后面。`,
        chart.transmit.name.includes('反吟') || chart.transmit.name.includes('伏吟')
          ? '伏吟宜把旧事做完，反吟宜先留退路，再决定是否改道。'
          : '按初传的五行安排这一步的方位和先后，不把末传提前。',
      ]),
    ],
  };
}
