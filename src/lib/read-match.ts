import { chartBazi } from './bazi.ts';
import type { BirthInput } from './birth.ts';
import { matchCharts, type MatchPart } from './match.ts';
import { block, type Reading } from './reading.ts';

function explain(part: MatchPart): string {
  const text = part.detail;
  if (text.includes('六合')) return `${text}，记 ${part.score} 分。六合是地支相合，相处时容易把对方的步调收进来，这一项给满分档。`;
  if (text.includes('三合')) return `${text}，记 ${part.score} 分。三合是同一局的地支，方向一致，仍要各自把话说完。`;
  if (text.includes('相冲')) return `${text}，记 ${part.score} 分。相冲是对冲，作息、住处或决定容易对着来，宜把分歧写成两条选择。`;
  if (text.includes('相刑')) return `${text}，记 ${part.score} 分。相刑是别扭，不是不能相处，是同一件事会反复卡。`;
  if (text.includes('相害')) return `${text}，记 ${part.score} 分。相害是暗里不顺，重要的承诺宜当面复述一遍。`;
  if (text.includes('五合')) return `${text}，记 ${part.score} 分。日干五合，处事容易互相接话。`;
  if (text.includes('相生')) return `${text}，记 ${part.score} 分。五行相生，一个推进，一个承接。`;
  if (text.includes('同类') || text.includes('比和')) return `${text}，记 ${part.score} 分。同类或比和，节奏接近，也容易一起固执。`;
  return `${text}，记 ${part.score} 分。这一项没有明显的合或冲，按平常相处来看。`;
}

export function readMatch(left: BirthInput, right: BirthInput): Reading {
  const a = chartBazi(left);
  const b = chartBazi(right);
  const result = matchCharts(left, right);
  const ea = a.strength.dayElement;
  const eb = b.strength.dayElement;
  const complement = a.strength.favored.includes(eb) || b.strength.favored.includes(ea);
  return {
    blocks: [
      block('day', '双方日主', [
        `甲方${a.pillars[2]?.gan}${ea}，${a.strength.label}，喜用${a.strength.favored.join('、')}。`,
        `乙方${b.pillars[2]?.gan}${eb}，${b.strength.label}，喜用${b.strength.favored.join('、')}。`,
        complement
          ? '有一方的喜用里含着另一方的日主五行，日常里可以互相补一补。'
          : '两边的喜用都不是对方的日主，相处要靠具体安排，不能只靠五行来补。',
      ]),
      block('animal', '生肖', [
        `甲方生肖${a.zodiac}，年支${a.pillars[0]?.zhi}。乙方生肖${b.zodiac}，年支${b.pillars[0]?.zhi}。`,
        explain(result.parts[0] ?? { name: '年支', score: 0, detail: '未能比较' }),
      ]),
      block('element', '五行互补', [
        explain(result.parts[2] ?? { name: '五行', score: 0, detail: '未能比较' }),
        explain(result.parts[3] ?? { name: '纳音', score: 0, detail: '未能比较' }),
        `日干一项：${explain(result.parts[1] ?? { name: '日干', score: 0, detail: '未能比较' })}`,
      ]),
      block('score', '合冲刑害', [
        ...result.parts.map(explain),
        `四项合计 ${result.total}，记为「${result.label}」。分数只比较年支、日干、五行和纳音，不作成婚的判断。`,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：双方日主是${a.pillars[2]?.gan}${ea}与${b.pillars[2]?.gan}${eb}，合计 ${result.total}。怎么做：大事分开谈，各留一段自己的时间。`,
        result.parts.some((part) => part.detail.includes('冲') || part.detail.includes('刑') || part.detail.includes('害'))
          ? `冲、刑或害落在${result.parts.filter((part) => /冲|刑|害/.test(part.detail)).map((part) => part.name).join('、')}。相处时把分歧写成两个可选做法，不在同一晚决定钱和住处。各自保留一段不被打断的时间。`
          : '没有明显的冲、刑、害。仍不要把两个人的日程完全叠在一起，各留一段自己的时间。',
        complement
          ? '喜用互补时，家务和决定按各自擅长的五行来分：谁的日主被对方喜用，谁就少揽对方已经在做的事。'
          : '喜用并不互补。需要配合时用清单，不用脾气去补五行。',
      ]),
    ],
  };
}
