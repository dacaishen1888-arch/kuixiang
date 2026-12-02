import { chartBazi, type Pillar } from './bazi.ts';
import type { BirthInput } from './birth.ts';

const HE6 = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
const CHONG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
const HAI = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
const SAN = ['申子辰', '寅午戌', '巳酉丑', '亥卯未'];
const HE5 = ['甲己', '乙庚', '丙辛', '丁壬', '戊癸'];
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export type MatchPart = { name: string; score: number; detail: string };
export type MatchResult = { total: number; label: string; parts: MatchPart[] };

function pair(a: string, b: string, table: string[]): boolean {
  return table.some((item) => item.includes(a) && item.includes(b));
}

function animalPart(yearA: string, yearB: string, name = '年支'): MatchPart {
  if (pair(yearA, yearB, HE6)) return { name, score: 25, detail: `${yearA}${yearB}六合` };
  if (SAN.some((item) => item.includes(yearA) && item.includes(yearB))) return { name, score: 20, detail: `${yearA}${yearB}三合` };
  if (pair(yearA, yearB, CHONG)) return { name, score: 6, detail: `${yearA}${yearB}相冲` };
  if ('寅巳申'.includes(yearA) && '寅巳申'.includes(yearB) && yearA !== yearB) return { name, score: 8, detail: `${yearA}${yearB}相刑` };
  if ('丑戌未'.includes(yearA) && '丑戌未'.includes(yearB) && yearA !== yearB) return { name, score: 8, detail: `${yearA}${yearB}相刑` };
  if (pair(yearA, yearB, HAI)) return { name, score: 10, detail: `${yearA}${yearB}相害` };
  if (yearA === yearB) return { name, score: 14, detail: `${yearA}${yearB}比和` };
  return { name, score: 16, detail: `${yearA}${yearB}平` };
}

function stemPart(dayA: string, dayB: string): MatchPart {
  if (HE5.some((item) => item.includes(dayA) && item.includes(dayB))) return { name: '日干', score: 25, detail: `${dayA}${dayB}五合` };
  if (dayA === dayB) return { name: '日干', score: 14, detail: `${dayA}${dayB}比和` };
  return { name: '日干', score: 16, detail: `${dayA}${dayB}无合` };
}

function elementPart(a: Pillar[], b: Pillar[]): MatchPart {
  const ea = a[2]?.gan ?? '';
  const eb = b[2]?.gan ?? '';
  const map: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const xa = map[ea] ?? '土';
  const xb = map[eb] ?? '土';
  if (SHENG[xa] === xb || SHENG[xb] === xa) return { name: '五行', score: 22, detail: `${xa}与${xb}相生` };
  if (xa === xb) return { name: '五行', score: 16, detail: `${xa}与${xb}同类` };
  return { name: '五行', score: 12, detail: `${xa}与${xb}需互相照应` };
}

function nayinPart(a: string, b: string): MatchPart {
  const el = (text: string) => ['木', '火', '土', '金', '水'].find((item) => text.endsWith(item)) ?? '土';
  const xa = el(a);
  const xb = el(b);
  if (SHENG[xa] === xb || SHENG[xb] === xa) return { name: '纳音', score: 22, detail: `${a}与${b}相生` };
  if (xa === xb) return { name: '纳音', score: 16, detail: `${a}与${b}同类` };
  return { name: '纳音', score: 12, detail: `${a}与${b}关系平常` };
}

export function matchCharts(left: BirthInput, right: BirthInput): MatchResult {
  const a = chartBazi(left);
  const b = chartBazi(right);
  const parts = [
    animalPart(a.pillars[0].zhi, b.pillars[0].zhi, '年支'),
    animalPart(a.pillars[1].zhi, b.pillars[1].zhi, '月支'),
    animalPart(a.pillars[3].zhi, b.pillars[3].zhi, '时支'),
    stemPart(a.pillars[2].gan, b.pillars[2].gan),
    elementPart(a.pillars, b.pillars),
    nayinPart(a.pillars[0].naYin, b.pillars[0].naYin),
  ];
  const maxima = [25, 25, 25, 25, 22, 22];
  const raw = parts.reduce((sum, item) => sum + item.score, 0);
  const scaled = parts.map((part, index) => ({
    ...part,
    score: Math.round((part.score / maxima[index]) * 100),
  }));
  const total = Math.round((raw / maxima.reduce((sum, item) => sum + item, 0)) * 100);
  const label = total >= 80 ? '较为相合' : total >= 65 ? '可以相处' : total >= 50 ? '需多磨合' : '冲突较多';
  return { total, label, parts: scaled };
}
