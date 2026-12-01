import type { LiuYaoChart } from './liuyao.ts';
import { block, type Reading } from './reading.ts';

const YAO = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
const EL: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const PALACE_EL: Record<string, string> = { 乾: '金', 兑: '金', 离: '火', 震: '木', 巽: '木', 坎: '水', 艮: '土', 坤: '土' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export function readLiuyao(chart: LiuYaoChart): Reading {
  const moving = chart.lines.filter((line) => line.moving);
  const shi = chart.lines.find((line) => line.marker === '世');
  const ying = chart.lines.find((line) => line.marker === '应');
  const useful = shi?.relative ?? '世爻';
  const same = chart.lines.filter((line) => line.relative === useful);
  const palaceEl = PALACE_EL[chart.palace] ?? '土';
  const dayEl = EL[chart.dayStem] ?? '土';
  const dayHelps = SHENG[dayEl] === palaceEl || dayEl === palaceEl;
  return {
    blocks: [
      block('ben', '本卦卦辞', [
        `${chart.original.name}。${chart.original.judgment}`,
        '卦辞用《周易》通行文字，下面的取舍是本盘自己的规则，不是某家的断语。',
      ]),
      block('bian', '变卦卦辞', [
        moving.length
          ? `${chart.changed.name}。${chart.changed.judgment}动爻翻转之后看这一卦，代表事情变化后的方向。`
          : `本卦无动爻。变卦${chart.changed.name}只作参照，仍以本卦卦辞为主。${chart.changed.judgment}`,
      ]),
      block('dong', '动爻爻辞', moving.length
        ? moving.map((line) => `${YAO[line.index - 1]} ${line.yang ? '○' : '×'}。${chart.original.lines[line.index - 1] ?? ''}`)
        : ['六爻皆静，没有单独的动爻爻辞。']),
      block('shiying', '世应', [
        shi ? `世爻在${YAO[shi.index - 1]}，${shi.relative}，纳甲${shi.najia}，六神${shi.god}。世爻代表问事的人自己。` : '未见世爻。',
        ying ? `应爻在${YAO[ying.index - 1]}，${ying.relative}，纳甲${ying.najia}，六神${ying.god}。应爻代表对方、事情的落点。` : '未见应爻。',
        shi && ying && shi.moving && !ying.moving ? '世动应静，事情由自己推动。' : '',
        shi && ying && !shi.moving && ying.moving ? '应动世静，变化在对方或环境。' : '',
      ]),
      block('useful', '六亲用神与旺衰', [
        `以世爻的六亲${useful}为用神。用神在卦中出现${same.length}次，${same.some((line) => line.moving) ? '其中有发动，事情正在变化。' : '都没有发动，以原局为主。'}`,
        `本宫为${chart.palace}，五行属${palaceEl}。日干${chart.dayStem}属${dayEl}，${dayHelps ? '日辰对宫五行相生或同类，用神有日辰帮扶，记为较旺。' : '日辰不能生扶宫五行，用神靠爻本身的动静，记为平或偏弱。'}`,
        moving.length
          ? `综合：先看动爻爻辞，再用${useful}是否发动判断事情转不转。变卦${chart.changed.name}是转之后的样子，互卦${chart.mutual.name}看中间过程。`
          : `综合：无动爻，以${chart.original.name}的卦辞和世爻${useful}为主，互卦${chart.mutual.name}只看过程，不另起一断。`,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：用神是${useful}，宫在${chart.palace}，动爻${moving.length}个。怎么做：${dayHelps ? '可以推进一小步' : '先等，不追加投入'}。`,
        dayHelps && (shi?.moving || same.some((line) => line.moving))
          ? '用神得日辰帮扶并且发动，宜主动：把下一步写成一个当天能完成的动作。'
          : '用神未见帮扶或并未发动，宜等待：这几天不追加投入，先把已有的事收干净。',
        moving.length >= 3
          ? '动爻较多，变化挤在一起。一次只处理一条动爻所写的事，其余先记下。'
          : '动爻不多，按上面的一条做即可。',
        shi ? `应期看用神纳甲${shi.najia}的地支「${shi.najia.slice(-1)}」，对应含该地支的月份或时辰。这只是提示，不是保证哪一天发生。` : '',
        useful === '官鬼' ? '用神是官鬼时，少跟压力硬顶，把规则和期限问清楚再动。' : `凶象若来自变卦的不利爻辞，对应的事缩小范围，不把整件事停掉。`,
      ]),
    ],
  };
}
