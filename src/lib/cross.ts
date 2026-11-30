import type { BaziChart } from './bazi.ts';
import { patternName } from './read-bazi.ts';
import { qiongtong } from './qiongtong.ts';
import { listSihua, type ZiweiChart } from './ziwei.ts';

export type CrossDim = { name: string; bazi: string; ziwei: string; agree: boolean };
export type CrossRead = { dims: CrossDim[]; confidence: '高' | '中' | '低'; note: string };

function hasGod(chart: BaziChart, token: string): boolean {
  return chart.pillars.some((pillar) => `${pillar.shiShen}${pillar.hide.map((item) => item.shiShen).join('')}`.includes(token));
}

function palaceTone(chart: ZiweiChart, name: string): '顺' | '慎' {
  const palace = chart.palaces.find((item) => item.name === name);
  const ji = listSihua(chart.palaces).some((item) => item.palace === name && item.mutagen === '忌');
  if (ji) return '慎';
  if ((palace?.major.length ?? 0) > 0) return '顺';
  return '慎';
}

export function crossRead(bazi: BaziChart, ziwei: ZiweiChart): CrossRead {
  const wealthBazi = hasGod(bazi, '财') ? '财星在盘，可以经营' : '财星不显，宜靠技能';
  const wealthZi = palaceTone(ziwei, '财帛') === '顺' ? '财帛有主星且无化忌' : '财帛无主星或带化忌';
  const workBazi = hasGod(bazi, '官') || hasGod(bazi, '杀') ? '官杀在盘，职责明确' : '官杀不显，宜自己开局面';
  const workZi = palaceTone(ziwei, '官禄') === '顺' ? '官禄有主星且无化忌' : '官禄无主星或带化忌';
  const spouseToken = bazi.gender === 'male' ? '财' : '官';
  const bondBazi = hasGod(bazi, spouseToken) ? '配偶星在盘' : '配偶星不显';
  const bondZi = palaceTone(ziwei, '夫妻') === '顺' ? '夫妻宫无化忌' : '夫妻宫宜慢';
  const healthBazi = bazi.strength.strong ? '日主能扛' : '日主宜省力';
  const healthZi = palaceTone(ziwei, '疾厄') === '顺' ? '疾厄宫无化忌' : '疾厄宫宜先养息';
  const dims: CrossDim[] = [
    { name: '财运', bazi: wealthBazi, ziwei: wealthZi, agree: wealthBazi.includes('可以') === wealthZi.includes('无化忌') },
    { name: '事业', bazi: workBazi, ziwei: workZi, agree: workBazi.includes('明确') === workZi.includes('无化忌') },
    { name: '婚姻', bazi: bondBazi, ziwei: bondZi, agree: bondBazi.includes('在盘') === bondZi.includes('无化忌') },
    { name: '健康', bazi: healthBazi, ziwei: healthZi, agree: healthBazi.includes('能扛') === healthZi.includes('无化忌') },
  ];
  const climate = qiongtong(bazi.strength.dayMaster, bazi.pillars[1]?.zhi ?? '');
  const climateHit = bazi.strength.favored.some((el) => climate.includes(el));
  const pattern = patternName(bazi);
  const patternFit = bazi.strength.strong
    ? /官|杀|食|伤|财/.test(pattern)
    : /印|比|劫|禄|刃/.test(pattern);
  const votes = [climateHit, patternFit, bazi.strength.deLing === bazi.strength.strong].filter(Boolean).length;
  const confidence = votes >= 2 ? '高' : votes === 1 ? '中' : '低';
  const clashes = dims.filter((item) => !item.agree).map((item) => item.name);
  return {
    dims,
    confidence,
    note: clashes.length
      ? `${clashes.join('、')}两边说法不同，这些维度标为不确定。置信度${confidence}，只表示格局、调候、旺衰是否同向。`
      : `四项同向，可信度高。置信度${confidence}。`,
  };
}
