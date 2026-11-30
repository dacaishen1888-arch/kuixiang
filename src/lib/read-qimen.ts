import type { QimenChart, QimenPalace } from './qimen.ts';
import { block, type Reading } from './reading.ts';

export const QIMEN_TOPICS = [
  { id: 'ask', label: '问事' },
  { id: 'work', label: '事业' },
  { id: 'wealth', label: '财运' },
  { id: 'bond', label: '感情' },
  { id: 'health', label: '健康' },
  { id: 'travel', label: '出行' },
] as const;

export type QimenTopic = (typeof QIMEN_TOPICS)[number]['id'];

const DOOR_TEXT: Record<string, string> = {
  开: '开门主公开、职位和把事情摊到台面上。',
  休: '休门主休整、谈判和可以停一停的事。',
  生: '生门主财利、生长和值得投入的事。',
  伤: '伤门主竞争和损耗，宜速战，不宜久拖。',
  杜: '杜门主阻塞和保密，适合收，不适合大张旗鼓。',
  景: '景门主文书、展示和消息。',
  死: '死门主停滞，旧事不宜再追加投入。',
  惊: '惊门主口舌和惊吓，合同与承诺要逐句看。',
};

const GOOD_DOOR = new Set(['开', '休', '生']);

function cells(chart: QimenChart): QimenPalace[] {
  return chart.palaces.filter((palace) => palace.palace !== 5);
}

function findPalace(chart: QimenChart, topic: QimenTopic): { palace: QimenPalace; why: string } {
  const list = cells(chart);
  const lead = list.find((palace) => palace.leadStar) ?? list[0];
  if (!lead) {
    return { palace: chart.palaces[0], why: '盘上没有可落的宫，改看中宫所寄。' };
  }
  if (topic === 'ask') return { palace: lead, why: '问事看值符所落之宫。' };
  if (topic === 'work') return { palace: list.find((palace) => palace.door === '开') ?? lead, why: '事业以开门为用神。' };
  if (topic === 'wealth') return { palace: list.find((palace) => palace.door === '生') ?? lead, why: '财运以生门为用神。' };
  if (topic === 'bond') return { palace: list.find((palace) => palace.god === '六合') ?? list.find((palace) => palace.heavenStems.includes('乙')) ?? lead, why: '感情以六合为用神，不见则改看乙奇。' };
  if (topic === 'health') return { palace: list.find((palace) => palace.star === '天心' || palace.starExtra.includes('天心')) ?? lead, why: '健康以天心星为用神。' };
  return { palace: list.find((palace) => palace.god === '九天') ?? lead, why: '出行以九天为用神。' };
}

export function readQimen(chart: QimenChart, topic: QimenTopic = 'ask'): Reading {
  const { palace, why } = findPalace(chart, topic);
  const topicLabel = QIMEN_TOPICS.find((item) => item.id === topic)?.label ?? '问事';
  const related = chart.patterns.filter((item) => item.detail.includes(palace.name));
  const good = GOOD_DOOR.has(palace.door);
  const fallback = chart.palaces.find((item) => item.leadStar) ?? palace;
  return {
    blocks: [
      block('yong', `${topicLabel}用神`, [
        why,
        `用神落在${palace.name}宫，方位${palace.direction}。门为${palace.door || '—'}门，星为${palace.star}${palace.starExtra ? `，并见${palace.starExtra}` : ''}，神为${palace.god || '—'}。`,
        DOOR_TEXT[palace.door] ?? '此门只作参考。',
        `${palace.star}与${palace.god}同宫，事情的节奏跟这颗星的动静走，神则说明是明处还是暗处。`,
      ]),
      block('luck', '格局吉凶', related.length
        ? related.map((item) => `${item.luck}：${item.name}。${item.detail}。`)
        : [`${palace.name}宫没有落上基础格局。全局另有${chart.patterns.map((item) => item.name).join('、') || '无格局'}，不直接套到这件事情上。`]),
      block('direction', '方位建议', [
        good
          ? `${palace.door}门为吉门，这件事可以朝${palace.direction}安排座位、出行或洽谈。`
          : `${palace.door || '此'}门不是开、休、生。这件事不宜把重点放在${palace.direction}，可改到值符所在的${fallback.direction}（${fallback.name}宫）。`,
        palace.kong.length ? `宫内${palace.kong.join('')}空，答应的事要再确认一次。` : '此宫不空。',
        palace.horse ? '有马星，事情宜动不宜守。' : '',
      ]),
      block('remedy', '化解与趋避', [
        good
          ? `用神门为${palace.door}门，宜在这个时辰主动处理${topicLabel}，座位和出行朝${palace.direction}。过了这个时辰不必硬等，改看下一次开门、休门或生门。`
          : `用神落在${palace.door || '不利'}门，此事不宜在此时辰强推。可改到值符所在的${fallback.direction}（${fallback.name}宫），或等到开、休、生三门当值再办。`,
        related.some((item) => item.luck === '凶')
          ? `宫内有${related.filter((item) => item.luck === '凶').map((item) => item.name).join('、')}。这些格局在，就不要加码：不追加投入，不在这一方签长期约定。`
          : '用神宫没有凶格。按门的吉凶行动即可，不必另找仪式。',
        palace.kong.length ? '空亡时先确认对方是否真的答应，空则改期，不把口头话当成定局。' : '不空，答应过的事可以按原计划。',
      ]),
    ],
  };
}
