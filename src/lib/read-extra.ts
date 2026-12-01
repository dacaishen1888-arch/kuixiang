import type { NameAdvice, NameScore } from './naming.ts';
import type { HouseChart, MingGua } from './fengshui.ts';
import { pairSigns, type Sign } from './zodiac.ts';
import { block, type Reading } from './reading.ts';

const SIGN_LONG: Record<string, string> = {
  白羊: '白羊坐落在春季的开头，适合起一个新题目。做完比做大更重要，收尾最好另找一个较慢的人一起看。',
  金牛: '金牛看重手感、口味和存下来的东西。改变可以，但要给一段适应的时间，临时起意的承诺少说。',
  双子: '双子消息快，兴趣也多。同一周只认一件写在纸上的事，其余的当消息，不当任务。',
  巨蟹: '巨蟹先顾自己人，情绪到了才讲道理。把边界说清楚，关系反而更近。',
  狮子: '狮子需要被看见，也愿意把好处分出去。舞台之外要留没有观众的时间。',
  处女: '处女善于整理，标准也高。完成比完美更有用，清单画到能交差就可以停。',
  天秤: '天秤习惯先把两边摆平。自己的选择不要总排在最后，否则协调会变成拖延。',
  天蝎: '天蝎看得深，信任给得很慢。秘密少分享，分享了就不再试探。',
  射手: '射手喜欢远方和道理。出发之前把回程、预算和谁留下都写上。',
  摩羯: '摩羯能扛事，步子稳。成就来自连续的月份，不是来自一阵突击。',
  水瓶: '水瓶的想法常常和周围不一样。合群不必变成相同，把不同点说成一个具体做法即可。',
  双鱼: '双鱼感受细，想象也足。大事用纸记下来，不靠临场的感觉拍板。',
};

const USE: Record<string, string> = {
  生气: '生气方适合作为门口、书桌或常走动的一侧。',
  延年: '延年方适合会客和需要持久的工作。',
  天医: '天医方适合卧室和休息，不适合堆放杂物。',
  伏位: '伏位方适合维持原状，不必大改。',
  绝命: '绝命方少做大门和床头。',
  五鬼: '五鬼方少做炉灶和电箱之外的长期停留。',
  六煞: '六煞方少做卫生间以外的用水点。',
  祸害: '祸害方可以做储藏，少做决策时坐的位置。',
};

const FIX: Record<string, string> = {
  生气: '动线朝这边走，放浅绿色织物，不堆杂物堵门。',
  延年: '会客桌放这里，桌面留空，墙面用浅色。',
  天医: '床或休息椅靠这一侧，灯光暖，保持通风。',
  伏位: '维持现状，只做清洁，不改动线。',
  绝命: '床头和大门不要正对这一方，改成封闭柜子。',
  五鬼: '这里只做通道，不久坐，不放大面积红色。',
  六煞: '用水可以在这，少在这里谈钱和长期约定。',
  祸害: '做储藏，决定不要坐在这一方做。',
};

export function readSign(sign: Sign, otherName: string): Reading {
  const pair = pairSigns(sign.name, otherName);
  return {
    blocks: [
      block('sign', '太阳星座', [
        `${sign.name}，${sign.element}象，${sign.mode}。${sign.traits}`,
        SIGN_LONG[sign.name] ?? '按公历生日只取太阳星座。',
        '月亮和上升需要出生时刻与地点，这里不推。',
      ]),
      block('pair', '对照', [
        `与${otherName}对照，记 ${pair.score}。${pair.text}`,
        '对照只看两种元素是相辅、相同还是不同，不排盘，也不看行运。',
      ]),
      block('remedy', '化解与趋避', [
        pair.score >= 80
          ? `与${otherName}较合。一起做一件两周内能完成的小事，不必把关系说成注定。`
          : `与${otherName}需要把期待说具体。各自写下一件能做到的事，对不上的部分先不做。`,
      ]),
    ],
  };
}

export function readHouse(house: HouseChart, gua: MingGua | null): Reading {
  const good = house.directions.filter((item) => item.luck === '吉');
  const bad = house.directions.filter((item) => item.luck === '凶');
  const same = gua ? gua.group === house.group : false;
  return {
    blocks: [
      block('sit', '坐向', [
        `坐${house.mountain.name}向${house.facing.name}，为${house.trigram}宅，${house.group}宅。`,
        '八宅由坐山的卦变来：吉星落在与宅卦同组的四方，凶星落在另一组。',
      ]),
      block('person', '命卦与宅', gua
        ? [
            `命卦${gua.trigram}，${gua.group}命${gua.hosted ? '，五数寄宫' : ''}。`,
            same ? '命卦与宅同组，日常起居可以按本宅的吉方来放床和桌。' : '命卦与宅不同组，人与宅的吉方不一致。床位优先照顾常住的人，大门仍按宅卦。',
          ]
        : ['还没有命卦，下面只谈宅，不谈人。']),
      block('advice', '方位建议', [
        ...good.map((item) => `${item.direction}为${item.star}，${item.level}。${USE[item.star] ?? ''}`),
        `少停留的方位：${bad.map((item) => `${item.direction}${item.star}`).join('、')}。`,
      ]),
      block('remedy', '化解与趋避', [
        `为什么：坐${house.mountain.name}向${house.facing.name}定出${house.trigram}宅，吉凶星落在固定方位。怎么做：多停留在${good[0]?.direction ?? '吉方'}，少在凶方做决定。`,
        ...house.directions.map((item) => `${item.direction}${item.star}：${FIX[item.star] ?? '按吉凶决定停留时间。'}`),
        '调整只用摆设、颜色和动线，不购买法器，也不改承重墙。',
      ]),
    ],
  };
}

export function readNaming(advice: NameAdvice, score: NameScore | null): Reading {
  const given = score
    ? [
        `${score.full}，总分 ${score.total}，${score.label}。名字五行${score.wuxingText || '未定'}，笔画${score.strokes.join('/')}。`,
        `五格为${score.ge.map((item) => `${item.name}${item.reduced}${item.element}${item.level}`).join('、')}。三才${score.sancai}。`,
        score.wuxingText && [...score.wuxingText].some((el) => advice.favored.includes(el as NameAdvice['favored'][number]))
          ? '名字里至少有一个字的五行落在喜用上。'
          : '名字的五行还没有落在喜用上，可以换一个笔画五行不同的字再看。',
      ]
    : ['还没有指定名字。生成或填入之后，再按五格和喜用看这一条。'];
  return {
    blocks: [
      block('advice', '喜用取名', [
        `日主${advice.dayMaster}，${advice.label}。取名优先用${advice.favored.join('、')}，少用${advice.avoid.join('、')}。`,
        '笔画取康熙字典的繁体笔画，简体先对应到繁体再计数。五格外格用天格加地格减人格。这是结构分，不是命运结论。',
      ]),
      block('name', '这个名字', given),
      block('remedy', '化解与趋避', [
        `为什么：日主${advice.dayMaster}取喜用${advice.favored.join('、')}。怎么做：名字里尽量有这些五行，日常也用对应的颜色，不必反复改名。`,
        score && score.ge.some((item) => item.level === '凶')
          ? '五格里有凶数。若仍想用这个名字，就不要按凶格那一项去放大承诺，换一个笔画五行不同的字再比一次。'
          : '没有必须改掉的结构。不必反复改名。',
      ]),
    ],
  };
}
