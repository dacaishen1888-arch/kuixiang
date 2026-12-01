import type { DreamCategory } from './dreams.ts';
import type { Lot } from './lots.ts';
import { block, type Reading } from './reading.ts';
import type { Drawn } from './tarot.ts';

const DREAM_ACT: Record<DreamCategory, string> = {
  人物: '若梦里的人对应一段现实关系，用一句话把没说完的事说清楚；对不上现实的人，就不必去找。',
  动物: '先看自己最近被什么催着。减掉一件已经超负荷的事，不把动物当成预兆。',
  自然: '收拾一处环境，或出门走一段。梦里的天气不是预报。',
  物品: '检查一件被放下的实物或一笔账，找到就处理，找不到就停。',
  行为: '若梦里的动作是你想做又不敢做的，改成一个很小的版本试一次；若是害怕的，就先不做。',
  场所: '旧地方对应的事，把一句没说完的话说完；陌生地方则先不做大决定。',
};

export function dreamAction(category: DreamCategory): string {
  return DREAM_ACT[category];
}

const DREAM_MODERN: Record<DreamCategory, string> = {
  人物: '从心理上看，梦里的人常是你对某段关系的感受，不必当成对方真的来访。',
  动物: '动物多半放大了冲动或警觉。先问自己最近被什么追着，而不是去对号某种预兆。',
  自然: '天气和山水常对应情绪的起伏。把它当成心情的天气图，不当成预报。',
  物品: '丢失或损坏的东西，常是你担心没完成的事。核对现实里有没有对应的物件即可。',
  行为: '梦里的动作往往比人物更说明你想做或不敢做的事。',
  场所: '地方是记忆的容器。旧地多半连着旧事，新地多半是未知，都不必立刻行动。',
};

export function dreamModern(category: DreamCategory): string {
  return DREAM_MODERN[category];
}

export function readLot(lot: Lot): Reading {
  const pace = lot.level === '上上' || lot.level === '上'
    ? '签意偏顺。把签里提到的一件事写成今天能完成的一步，不另开新的。'
    : lot.level === '中'
      ? '签意平常。这周只处理已经开始的事，不追加投入。'
      : '签意偏滞。暂停扩张，把担心写成一条，等下一支签或下一次再议，不把它当成定局。';
  return {
    blocks: [
      block('remedy', '化解与趋避', [
        `为什么：这支签的等级是${lot.level}，诗意落在「${lot.poem.slice(0, 8)}」。怎么做：${pace}`,
        `事业参考「${lot.work}」，财运参考「${lot.wealth}」。做得到的就做一小步，做不到的放下，不必为此添置物品。`,
      ]),
    ],
  };
}

export function readTarot(drawn: Drawn[]): Reading {
  const reversed = drawn.filter((item) => item.reversed).length;
  const wait = reversed > drawn.length / 2;
  return {
    blocks: [
      block('remedy', '化解与趋避', [
        `为什么：${drawn.length}张里有${reversed}张逆位。怎么做：${wait ? '宜等待，本周不新开题目，先收一件已经开始的事' : '宜主动，选一张正位牌，做它写的那一件小事'}。`,
        ...drawn.map((item) => `${item.card.name}${item.reversed ? '逆位' : '正位'}：${item.reversed ? `先停一下，${item.card.reversed}` : `可以做，${item.card.upright}`}`),
      ]),
    ],
  };
}
