import { Solar } from 'lunar-javascript';
import type { BaziChart, Pillar } from './bazi.ts';
import { lifePalaceBranch, minorLimit } from './life-pace.ts';
import { qiongtong } from './qiongtong.ts';
import { isChong, isHalfSanhe } from './relations.ts';
import { block, type Reading } from './reading.ts';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const EL = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'] as const;
type El = (typeof EL)[number];

const SHENG: Record<El, El> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<El, El> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const REN: Record<string, string> = { 甲: '卯', 乙: '寅', 丙: '午', 丁: '巳', 戊: '午', 己: '巳', 庚: '酉', 辛: '申', 壬: '子', 癸: '亥' };

const GOD_TEXT: Record<string, string> = {
  比肩: '比肩是与日主同类又同阴阳的力量，主同伴、分权和自己亲手做的事。',
  劫财: '劫财是同类而阴阳不同的力量，主争夺、开销，也主能一起扛事的人。',
  食神: '食神是日主生出且阴阳相同的力量，主才艺、表达和慢慢兑现的成果。',
  伤官: '伤官是日主生出而阴阳不同的力量，主才思、挑剔，也主规则被打破。',
  偏财: '偏财是日主所克且阴阳相同的财，主流动的收入、外财和大方的花费。',
  正财: '正财是日主所克而阴阳不同的财，主稳定的收入、账目和可落实的资源。',
  七杀: '七杀是克日主且阴阳相同的力量，主压力、决断和需要扛住的职责。',
  正官: '正官是克日主而阴阳不同的力量，主规矩、职位和别人交付的责任。',
  偏印: '偏印是生日主且阴阳相同的力量，主旁门学问、灵感，也主想得多。',
  正印: '正印是生日主而阴阳不同的力量，主庇护、文书、学习和能歇下来的底气。',
};

const SHA_TEXT: Record<string, string> = {
  天乙贵人: '天乙贵人按日干取，落在哪一柱，那一段就更容易遇到肯帮忙的人。',
  文昌: '文昌主文书与考试，落在的柱位适合把事情写成文字再推进。',
  禄神: '禄神是日干的临官之地，主有一份可依靠的收入或职位。',
  羊刃: '羊刃主锋利和决断，有担当，也容易过刚，宜配印或官来收。',
  天德: '天德随月建，主这一步有人缓颊，不利的事可以往和气上转。',
  月德: '月德也随月建，主处事留有余地，适合协商而不是硬顶。',
  驿马: '驿马主走动、调动和外地的机会，事情不宜一直困在原地。',
  桃花: '桃花主人缘与吸引，感情和合作都更热闹，边界要先说清。',
  华盖: '华盖主独处、技艺和信仰，适合深钻，不适合靠热闹成事。',
  将星: '将星主能被推到前台，适合带一个小局面。',
  劫煞: '劫煞主突来的损耗，计划要留余量，不宜孤注。',
  亡神: '亡神主心神不宁或暗中的消耗，重要的话宜当面说完。',
};

const NATURE: Record<El, [string, string]> = {
  木: ['做事要有生长的空间，嫌被一次定死。', '标准多、推进慢，适合先扎根再伸展。'],
  火: ['表达直接，事情一热就想做成。', '热度来得快，收尾要靠别人提醒。'],
  土: ['信守承诺，喜欢把局面放稳。', '变化来时会先观望，答应了就不易改。'],
  金: ['重视规矩和结果，决断清楚。', '标准偏硬，委屈自己或别人都不太说。'],
  水: ['想得远，消息灵，适应新环境快。', '力量偏散时容易同时开很多头。'],
};

function elOf(gan: string): El {
  return EL[STEMS.indexOf(gan)] ?? '土';
}

export function tenGod(day: string, other: string): string {
  if (!day || !other || day === other) return day === other ? '比肩' : '';
  const de = elOf(day);
  const oe = elOf(other);
  const same = STEMS.indexOf(day) % 2 === STEMS.indexOf(other) % 2;
  if (de === oe) return same ? '比肩' : '劫财';
  if (SHENG[de] === oe) return same ? '食神' : '伤官';
  if (KE[de] === oe) return same ? '偏财' : '正财';
  if (KE[oe] === de) return same ? '七杀' : '正官';
  if (SHENG[oe] === de) return same ? '偏印' : '正印';
  return '';
}

function patternOf(pillars: Pillar[]): string {
  const day = pillars[2];
  const month = pillars[1];
  if (!day || !month) return '未能定格';
  const stemGod = month.shiShen;
  const qiGod = month.hide[0]?.shiShen || tenGod(day.gan, month.hide[0]?.gan ?? '');
  if (stemGod === '比肩' && month.zhi === LU[day.gan]) return '建禄格';
  if (stemGod === '劫财' && month.zhi === REN[day.gan]) return '月刃格';
  if (stemGod && !'比肩劫财日主'.includes(stemGod)) return `${stemGod}格`;
  if (qiGod && !'比肩劫财'.includes(qiGod)) return `${qiGod}格`;
  return month.zhi === LU[day.gan] ? '建禄格' : '月刃格';
}

function placesOf(chart: BaziChart): string[] {
  const lines: string[] = [];
  for (const pillar of chart.pillars) {
    if (pillar.shiShen && pillar.shiShen !== '日主') {
      lines.push(`${pillar.label}天干${pillar.gan}是${pillar.shiShen}。${GOD_TEXT[pillar.shiShen] ?? ''}`);
    }
    for (const hide of pillar.hide) {
      if (!hide.shiShen) continue;
      lines.push(`${pillar.label}藏${hide.gan}，记作${hide.shiShen}。`);
    }
  }
  return lines;
}

function elementLines(chart: BaziChart): string[] {
  const scores = chart.strength.scores;
  const ranked = (Object.keys(scores) as El[]).sort((a, b) => scores[b] - scores[a]);
  const top = ranked[0] ?? '土';
  const low = ranked[ranked.length - 1] ?? '水';
  return [
    ranked.map((el) => `${el} ${scores[el]}`).join('，') + '。',
    `数量最高的是${top}，最低的是${low}。高于日主同类的五行，盘面上更热闹；低于它的，要靠岁运来补。`,
    chart.strength.strong
      ? '日主偏旺时，旺的同类再增，事情容易只按自己的办法做。'
      : '日主偏弱时，生扶的五行是底气，克泄太重就会觉得事多身累。',
  ];
}

function domain(chart: BaziChart, kind: '性格' | '事业' | '财运' | '婚姻' | '健康'): string[] {
  const { dayMaster, dayElement, strong, favored } = chart.strength;
  const gods = new Set(chart.pillars.flatMap((pillar) => [pillar.shiShen, ...pillar.hide.map((item) => item.shiShen)]));
  const has = (name: string) => gods.has(name);
  const pair = NATURE[dayElement];
  const tone = strong ? pair[0] : pair[1];
  if (kind === '性格') {
    return [`${dayMaster}${dayElement}日主，${chart.strength.label}。${tone}`, '性格只按日主五行和旺衰来写，不把神煞当成定论。'];
  }
  if (kind === '事业') {
    const office = has('正官') || has('七杀');
    return [
      office
        ? '盘里见官杀，事业多与职责、考核或别人交付的任务有关。'
        : '官杀不显，事业更适合靠手艺、作品或自己开的局面，而不是等一个头衔。',
      strong
        ? `身旺能承担${favored.includes('水') || favored.includes('木') ? '需要规矩和输出的' : ''}岗位，忌把所有决定都揽在自己身上。`
        : '身弱不宜同时扛太多头衔，先找印星（生我的五行）代表的学习、资质或靠山，再接责任。',
      `为什么：月令与十神定出${chart.strength.band}，喜用是${favored.join('、') || '未定'}。怎么做：${howTo(favored[0] ?? dayElement)}`,
    ];
  }
  if (kind === '财运') {
    const where = chart.pillars.filter((pillar) => pillar.shiShen.includes('财') || pillar.hide.some((item) => item.shiShen.includes('财')));
    return [
      where.length
        ? `财星出现在${where.map((pillar) => pillar.label).join('、')}。${has('偏财') ? '偏财多流动，账要当日清。' : ''}${has('正财') ? '正财宜按月积累。' : ''}`
        : '天干与藏干都没有明显的财星，收入更靠技能和职位，不宜靠一次投机。',
      strong ? '身旺能担财，见财可以做，仍要留出现金。' : '身弱见财容易忙而少存，先把身体和技能稳住。',
      `为什么：财是我克的五行。怎么做：${howTo(favored[0] ?? dayElement)}收入按月记账，不一次押上。`,
    ];
  }
  if (kind === '婚姻') {
    const star = chart.gender === 'male' ? '财' : '官杀';
    const blob = (pillar: Pillar) => `${pillar.shiShen}${pillar.hide.map((item) => item.shiShen).join('')}`;
    const spouse = chart.pillars.filter((pillar) => (chart.gender === 'male' ? blob(pillar).includes('财') : blob(pillar).includes('官') || blob(pillar).includes('杀')));
    return [
      chart.gender === 'male'
        ? '男命以财星为配偶星。财星稳，相处讲实际；财星动在时柱，缘分来得晚一点。'
        : '女命以官杀为配偶星。正官主规矩内的关系，七杀主吸引强、也更要讲边界。',
      spouse.length ? `${star}落在${spouse.map((pillar) => pillar.label).join('、')}，这段关系会牵动那一柱所代表的年份或人事。` : `盘面上${star}不显，婚姻不宜只看一个神煞，要连大运一起看。`,
      `为什么：配偶星看落在哪一柱。怎么做：大事放在喜用${favored[0] ?? dayElement}对应的白天处理，晚上不谈搬家和分手。`,
    ];
  }
  const body: Record<El, string> = {
    木: '木主筋脉和眼睛，过旺或过弱都宜让作息有昼夜。',
    火: '火主心血和睡眠，连续赶工最耗这一行。',
    土: '土主脾胃，饮食不按时比偶发的辛劳更明显。',
    金: '金主呼吸和皮肤，空气与作息比进补更要紧。',
    水: '水主肾与寒湿，久坐和受凉要分开调。',
  };
  return [body[dayElement], `为什么：健康提醒只按日主五行。怎么做：${GUIDE[dayElement].rest}。这不是诊断，也不代替就医。`];
}

function howTo(el: El): string {
  const item = GUIDE[el];
  return `颜色可用${item.color}，方位多朝${item.dir}，行业可考虑${item.work}，作息上${item.rest}。`;
}

const GUIDE: Record<El, { color: string; dir: string; num: string; work: string; thing: string; rest: string }> = {
  木: { color: '青绿', dir: '东', num: '3 与 8', work: '教育、园林、纺织、策划', thing: '木质或麻棉', rest: '天亮后处理要推进的事' },
  火: { color: '红与紫', dir: '南', num: '2 与 7', work: '传播、餐饮、照明、表演', thing: '暖色织物', rest: '上午见光，夜里按时停' },
  土: { color: '黄与褐', dir: '中、西南或东北', num: '5 与 0', work: '仓储、房产、农食、行政', thing: '陶瓷或石质小物', rest: '三餐定时，少连续熬夜' },
  金: { color: '白与金', dir: '西', num: '4 与 9', work: '财务、器械、法律、精密制作', thing: '金属小饰，不必成套', rest: '房间通风，决定放在白天' },
  水: { color: '黑与蓝', dir: '北', num: '1 与 6', work: '流通、交通、研究、贸易', thing: '玻璃或深色布', rest: '久坐起来走一走，多喝水' },
};

const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

function combinedClash(chart: BaziChart, year: number): string[] {
  const yun = chart.daYun.find((row) => row.ganZhi && year >= row.startYear && year <= row.endYear);
  const flow = yun?.liuNian.find((row) => row.year === year);
  const lines: string[] = [];
  for (const pillar of chart.pillars) {
    const yunHit = Boolean(yun && CHONG[yun.ganZhi[1] ?? ''] === pillar.zhi);
    const flowHit = Boolean(flow && CHONG[flow.ganZhi[1] ?? ''] === pillar.zhi);
    if (yunHit && flowHit) lines.push(`大运${yun?.ganZhi}与${year}流年${flow?.ganZhi}都冲${pillar.label}${pillar.ganZhi}。合成一句：这一柱少做不能反悔的决定。`);
    else if (yunHit) lines.push(`大运${yun?.ganZhi}冲${pillar.label}${pillar.ganZhi}。这一步少做不能反悔的决定。`);
    else if (flowHit) lines.push(`${year}流年${flow?.ganZhi}冲${pillar.label}${pillar.ganZhi}。这一年少做不能反悔的决定。`);
  }
  const gods = [yun ? tenGod(chart.pillars[2]?.gan ?? '', yun.ganZhi[0] ?? '') : '', flow ? tenGod(chart.pillars[2]?.gan ?? '', flow.ganZhi[0] ?? '') : ''];
  if (gods.some((god) => god === '比肩' || god === '劫财')) lines.push('大运或流年见比劫，有夺财的可能。账分开，不替人作大额担保。');
  return lines;
}

function remedyLines(chart: BaziChart, year: number): string[] {
  const use = chart.strength.favored.map((el) => {
    const item = GUIDE[el];
    return `喜用${el}：颜色可用${item.color}，方位多朝${item.dir}，数字留意 ${item.num}。行业可考虑${item.work}。日常用${item.thing}就够，不必另买法器。作息上，${item.rest}。`;
  });
  const skip = chart.strength.avoid.map((el) => `${el}（${GUIDE[el].color}、${GUIDE[el].dir}）`).join('，');
  const notes = combinedClash(chart, year);
  return [
    ...use,
    `忌神${chart.strength.avoid.join('、')}宜少加重：${skip}。少把这些颜色铺满卧室，少在对应方位久坐做重大决定。这是少加重，不是禁绝。`,
    notes.length ? notes.join('') : '这步大运和流年没有与四柱形成冲、伏吟或反吟，按喜用的日常安排即可。',
  ];
}

function luckLines(chart: BaziChart, year: number): string[] {
  const yun = chart.daYun.find((row) => row.ganZhi && year >= row.startYear && year <= row.endYear);
  if (!yun) return [`${year}年不在已排的大运范围内。`];
  const flow = yun.liuNian.find((row) => row.year === year);
  const day = chart.pillars[2]?.gan ?? '';
  const yunGod = tenGod(day, yun.ganZhi[0] ?? '');
  const flowGod = flow ? tenGod(day, flow.ganZhi[0] ?? '') : '';
  const dayZhi = chart.pillars[2]?.zhi ?? '';
  const yunZhi = yun.ganZhi[1] ?? '';
  const link = isHalfSanhe(dayZhi, yunZhi) ? `日支${dayZhi}与大运${yunZhi}为半三合，中神在内，干支合看。` : '大运干支合看，不把天干、地支截成两截。冲日柱只在化解里写一次。';
  return [
    `当前大运${yun.ganZhi}，${yun.startYear}至${yun.endYear}年，${yun.startAge}至${yun.endAge}岁。天干${yun.ganZhi[0]}对日主是${yunGod || '未定'}。${GOD_TEXT[yunGod] ?? '这步大运按天干的十神看主题。'}${link}`,
    flow
      ? `${year}流年${flow.ganZhi}，天干是${flowGod || '未定'}。流年只改这一年的主题，不改原局的旺衰。`
      : `${year}的流年未列入这步大运。`,
    '为什么：大运管这一步的十年，流年只改这一年。怎么做：先按大运的十神定主题，再按流年决定这一年做不做。',
  ];
}

function flowMonths(year: number): string[] {
  return Array.from({ length: 12 }, (_, index) => {
    const lunar = Solar.fromYmdHms(year, index + 1, 15, 12, 0, 0).getLunar();
    const ec = lunar.getEightChar();
    ec.setSect(2);
    return `${index + 1}月${ec.getMonth()}`;
  });
}

function todayLine(dayGan: string): string {
  const now = new Date();
  const lunar = Solar.fromYmdHms(now.getFullYear(), now.getMonth() + 1, now.getDate(), 12, 0, 0).getLunar();
  const ec = lunar.getEightChar();
  ec.setSect(2);
  const god = tenGod(dayGan, ec.getDayGan());
  return `今日${ec.getDay()}，天干对日主是${god || '未定'}。${GOD_TEXT[god] ?? '按这个十神安排今天一件事。'}`;
}

function keyYears(chart: BaziChart, dayZhi: string): string[] {
  const hits = chart.daYun.flatMap((row) => row.liuNian).filter((row) => row.ganZhi && (isChong(row.ganZhi[1] ?? '', dayZhi) || isHalfSanhe(row.ganZhi[1] ?? '', dayZhi)));
  if (!hits.length) return ['已排的流年里，没有与日支相冲或半合的年份。'];
  return hits.slice(0, 8).map((row) => `${row.year}年${row.ganZhi}${isChong(row.ganZhi[1] ?? '', dayZhi) ? '冲日支' : '与日支半合'}，这一年的主题更集中。`);
}

export function readBazi(chart: BaziChart, year = new Date().getFullYear()): Reading {
  const s = chart.strength;
  const pct = Math.round(s.ratio * 100);
  const pattern = patternOf(chart.pillars);
  const sha = chart.shenSha.length
    ? chart.shenSha.map((item) => {
        const key = item.name.replace(/（.+$/, '');
        return `${item.name}在${item.where}。${SHA_TEXT[key] ?? '此煞只作参考，要与旺衰一起看。'}`;
      })
    : ['这一盘没有检出常用神煞。'];
  const periods = chart.daYun.filter((row) => row.ganZhi).map((row) => {
    const god = tenGod(s.dayMaster, row.ganZhi[0] ?? '');
    const current = year >= row.startYear && year <= row.endYear;
    return `${current ? '当前大运。' : ''}${row.ganZhi}，${row.startAge}至${row.endAge}岁（${row.startYear}–${row.endYear}）。天干是${god || '未定'}。${GOD_TEXT[god] ?? ''}`;
  });
  return {
    blocks: [
      block('summary', '一句话', [
        `${chart.pillars.map((pillar) => pillar.ganZhi).join(' ')}。日主${s.dayMaster}${s.dayElement}，${s.label}，强弱 ${s.score} 分。格局是${pattern}。主喜${s.useful[0]?.element ?? '未定'}，辅喜${s.useful[1]?.element ?? '未单列'}。`,
        `为什么：月令${chart.pillars[1]?.zhi ?? ''}，通根 ${s.roots} 处，${s.deShi ? '有比劫透干' : '比劫不透'}。怎么做：${howTo(s.favored[0] ?? s.dayElement)}`,
      ]),
      block('pillars', '什么是四柱', [
        '四柱是年柱、月柱、日柱、时柱，每柱一个天干一个地支。日主就是日柱的天干，整盘以它为「我」。',
        '年看少年和长辈，月看青年与父母兄弟，日看自己和配偶，时看晚年和子女。出生时间和出生地要填准；只有靠近时辰交界，真太阳时才会把时柱改掉。',
      ]),
      block('strength', '日主强弱', [
        `日主${s.dayMaster}${s.dayElement}，同类五行约占全盘 ${pct}%。得令是指月支本气与日主同类。${s.deLing ? '本盘得令。' : '本盘月支本气不是日主五行，记为失令。'}${s.deDi ? '日支十二长生落入长生、冠带、临官或帝旺，记为得地。' : '日支未落入长生至帝旺，记为失地。'}${s.deShi ? '天干有同类透出，记为得势。' : '天干没有别的同类，记为失势。'}${s.deSheng ? '有印星来生，记为得生。' : '印星不显，记为不得生。'}通根 ${s.roots} 处。`,
        `强弱分 ${s.score}（0 到 100）。月令权重最高，再加通根、透干、得地、得势、得生，并按六冲、刑、害、破减根。天干五合、地支六合只在月令支持化神时才合化，否则只算合绊。半三合必须带子午卯酉。不再单用同类占 22% 这一条线。本盘是${s.label}。`,
        '《滴天髓》说：「能知衰旺之真机，其于三命之奥，思过半矣。」这里的旺衰是简化判断，不作调候，也不是唯一流派。',
      ]),
      block('useful', '喜用与忌神', [
        ...s.useful.map((item) => `${item.role}${item.element}：${item.reason}`),
        s.bridge || '主喜和辅喜都可用，先用主喜，辅喜用来承接。',
        `忌神是${s.avoid.join('、') || '未单列'}。忌神不是凶神，只是不宜再加码。若某一行能生主喜，它不列入忌神，按通关来用。`,
        `怎么做：${s.favored.map((el) => howTo(el)).join('')}`,
      ]),
      block('pattern', '格局', [
        `月柱${chart.pillars[1]?.ganZhi ?? ''}。月干若是官、杀、印、食伤或财，即以月干定格；月干若是比劫，则改用月支本气。本盘取${pattern}。`,
        '格局只说明月令最显眼的十神，不代替旺衰，也不保证应验某一件事。',
        `为什么：月柱${chart.pillars[1]?.ganZhi ?? ''}最显眼的十神是${pattern.replace('格', '')}。怎么做：按这个十神安排一种职责，不把格局当成应验的保证。`,
      ]),
      block('gods', '十神与柱位', [
        '十神是日主和其他天干的关系：同我为比劫，我生为食伤，我克为财，克我为官杀，生我为印。正与偏只差阴阳是否相同。',
        '为什么：每一柱的天干和藏干都相对日主取十神。怎么做：年柱看长辈与早年，月柱看事业环境，日柱看自己和配偶，时柱看晚年和子女。',
        ...placesOf(chart),
      ]),
      block('elements', '五行旺衰', elementLines(chart)),
      block('sha', '神煞', [
        ...sha,
        '为什么：神煞按日干或月令落到某一柱。怎么做：只把它当成那一柱的提醒，不单独下断。',
      ]),
      block('nayin', '纳音与空亡', [
        ...chart.pillars.map((pillar) => `${pillar.label}${pillar.ganZhi}，纳音${pillar.naYin}，空亡${pillar.xunKong}。`),
        `日柱空亡是${chart.dayXunKong}。空亡不是消失，是那一支的事少依赖口头承诺，宜写成文字。`,
        '为什么：纳音是干支的旧名，空亡是旬中没有的地支。怎么做：空亡所在的事写成文字再答应，不靠口头。',
      ]),
      block('nature', '性格', domain(chart, '性格')),
      block('work', '事业', domain(chart, '事业')),
      block('money', '财运', domain(chart, '财运')),
      block('marriage', '婚姻', domain(chart, '婚姻')),
      block('health', '健康', domain(chart, '健康')),
      block('periods', '大运分步', periods),
      block('luck', '当前大运与流年', luckLines(chart, year)),
      block('months', '流月与今日', [
        `${year}年流月（取每月十五的月柱）：${flowMonths(year).join('，')}。`,
        todayLine(s.dayMaster),
        '流月只改当月的节奏，不改原局旺衰。今日运势按今天的日干对日主的十神来安排一件事。',
      ]),
      block('years', '人生关键年份', [
        ...keyYears(chart, chart.pillars[2]?.zhi ?? ''),
        '为什么：这些年份的地支冲日支或与日支半合。怎么做：冲的年份少做不能反悔的决定，半合的年份把一件事做完。',
      ]),
      block('climate', '调候', [
        `日干${s.dayMaster}，月令${chart.pillars[1]?.zhi ?? ''}。穷通宝典取：${qiongtong(s.dayMaster, chart.pillars[1]?.zhi ?? '')}。`,
        '调候看月令寒暖燥湿需要的字，和旺衰的喜用可以不同。两者一致时更有把握，不一致就写不确定，不硬合成一个神。',
      ]),
      block('palace', '命宫与小限', [
        `命宫在${lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? '')}。小限${minorLimit(lifePalaceBranch(chart.pillars[1]?.zhi ?? '', chart.pillars[3]?.zhi ?? ''), chart.daYun.flatMap((row) => row.liuNian).find((row) => row.year === year)?.age ?? 1, chart.gender)}。`,
        '命宫与大运、流年合看：同支或半合则这一年的主题更集中，相冲则先处理命宫代表的住处与身份，再谈事业。',
      ]),
      block('accuracy', '准确度', [
        '干支、节气换月、起运岁数和真太阳时按历法计算，可以对照万年历。强弱、喜用、格局是简化判断，不同流派会不同。',
        '请填写准确的出生时间和出生地。时间差一个时辰，时柱和起运会变。',
      ]),
      block('remedy', '化解与趋避', remedyLines(chart, year)),
    ],
  };
}

export function patternName(chart: BaziChart): string {
  return patternOf(chart.pillars);
}
