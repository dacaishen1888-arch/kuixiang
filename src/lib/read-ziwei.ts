import { listSihua, sanFangSiZheng, type PalaceView, type ZiweiChart } from './ziwei.ts';
import { block, type Reading } from './reading.ts';

const MAJOR: Record<string, string> = {
  紫微: '紫微是帝座，做事要有名分，也容易把局面揽到自己身上。',
  天机: '天机主谋划和变动，点子多，决定宜写下来再改。',
  太阳: '太阳主公开和付出，位置得力则光明，失辉则劳而无名。',
  武曲: '武曲主财务和执行，讲结果，感情上偏慢热。',
  天同: '天同主和缓和享受，能把冲突降下温，也容易把期限放宽。',
  廉贞: '廉贞主规则里的激情，能管事，也容易因面子起争执。',
  天府: '天府主库藏和守成，擅长把已有的资源安排妥当。',
  太阴: '太阴主细腻和夜间的思考，宜静，不宜被催着表态。',
  贪狼: '贪狼主欲望和才艺，兴趣广，一件事做完再开下一件。',
  巨门: '巨门主口舌和辨析，适合把话说清楚，不宜用暗示。',
  天相: '天相主印信和协调，能做中间人，自己的立场要单独留一句。',
  天梁: '天梁主庇护和原则，肯帮忙，也容易用道理压过感受。',
  七杀: '七杀主开创和压力，能打硬仗，收兵的时间要先定。',
  破军: '破军主破旧立新，适合改制度、换环境，不宜守着旧账不放。',
};

const MINOR: Record<string, string> = {
  左辅: '左辅是助力，事情有人从旁补台。',
  右弼: '右弼是暗中的协助，贵在有人肯私下说真话。',
  文昌: '文昌主文书和考试。',
  文曲: '文曲主才艺和口才。',
  天魁: '天魁是白天的贵人，适合正式场合求助。',
  天钺: '天钺是夜间的贵人，适合内部引荐。',
  禄存: '禄存主稳定的资源，也主保守。',
  擎羊: '擎羊主冲劲和是非，行动前先收锋。',
  陀罗: '陀罗主拖延和反复，期限要写死。',
  火星: '火星主突发，快则成，躁则错。',
  铃星: '铃星主暗中的急，事情宜摊开。',
  地空: '地空主理想化，预算要另留一笔。',
  地劫: '地劫主耗散，大额支出宜分次。',
};

const ROLE: Record<string, string> = {
  命宫: '命宫是为人的底色。',
  兄弟: '兄弟宫看同辈与合作。',
  夫妻: '夫妻宫看婚配与相处。',
  子女: '子女宫看晚辈、学生和作品。',
  财帛: '财帛宫看求财的方式。',
  疾厄: '疾厄宫看劳累落在哪里，不是诊断。',
  迁移: '迁移宫看外出和所处的环境。',
  交友: '交友宫看朋友与部属。',
  仆役: '交友宫看朋友与部属。',
  官禄: '官禄宫看事业和职责。',
  事业: '官禄宫看事业和职责。',
  田宅: '田宅宫看家宅和置产。',
  福德: '福德宫看精神生活和能不能休息。',
  父母: '父母宫看长辈、上司和文书。',
};

const HUA: Record<string, string> = {
  禄: '化禄是这颗星的事情更容易得到资源和人情。',
  权: '化权是这颗星要做主，也更操劳。',
  科: '化科是名声、考试和文书加分。',
  忌: '化忌是这件事容易纠结，宜早说清楚，不宜拖成心结。',
};

const BRIGHT: Record<string, string> = {
  庙: '亮度在庙，星的力量充足。',
  旺: '亮度在旺，星能发挥作用。',
  得: '亮度在得地，力量中等偏上。',
  利: '亮度在利，能用，但不宜硬扛。',
  平: '亮度在平，平常发挥。',
  不: '亮度不足，事情要多借宫里的辅星。',
  陷: '亮度在陷，星的力量打折，宜借对宫或三方来补。',
};

const ORDER = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '仆役', '官禄', '事业', '田宅', '福德', '父母'];

function brightLine(name: string): string {
  return BRIGHT[name] ?? (name ? `亮度为${name}。` : '');
}

function palaceLine(palace: PalaceView): string {
  const majors = palace.major.length
    ? palace.major.map((star) => `${star.name}${star.brightness ? `（${star.brightness}）` : ''}${star.mutagen ? `化${star.mutagen}` : ''}。${MAJOR[star.name] ?? ''}${brightLine(star.brightness)}`).join('')
    : '本宫无主星，借对宫的主星一起看，不单独下断。';
  const aux = [...palace.minor, ...palace.adjective].slice(0, 2);
  const auxText = aux.length
    ? `辅星${aux.map((star) => star.name).join('、')}。${aux.map((star) => MINOR[star.name] ?? `${star.name}作点缀，不单独定论。`).join('')}`
    : '辅星不突出。';
  return `${palace.name}（${palace.stem}${palace.branch}）。${ROLE[palace.name] ?? ''}${majors}${auxText}`;
}

export function readZiwei(chart: ZiweiChart): Reading {
  const soul = chart.palaces.find((palace) => palace.name === '命宫');
  const soulStars = soul?.major.map((star) => star.name).join('、') || '无主星';
  const sihua = listSihua(chart.palaces);
  const triadBranches = sanFangSiZheng(soul?.branch ?? '');
  const triad = chart.palaces.filter((palace) => triadBranches.includes(palace.branch));
  const age = chart.flow.nominalAge;
  const limit = chart.palaces[chart.flow.decadalIndex] ?? chart.palaces.find((palace) => age != null && age >= palace.decadal[0] && age <= palace.decadal[1]);
  const ordered = [...chart.palaces].sort((a, b) => {
    const ia = ORDER.indexOf(a.name);
    const ib = ORDER.indexOf(b.name);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return {
    blocks: [
      block('soul', '命宫主星', [
        `命宫在${chart.soulPalace}，五行局${chart.fiveElements}，主星为${soulStars}。`,
        soul?.major.length
          ? soul.major.map((star) => `${MAJOR[star.name] ?? star.name}${brightLine(star.brightness)}`).join('')
          : '命宫无主星，先看对宫主星，再看三方有没有禄和辅星来撑。',
        `命主${chart.soul}，身主${chart.body}。命主看为人的倾向，身主看后天做事的方式。`,
      ]),
      block('palaces', '十二宫', ordered.map(palaceLine)),
      block('sihua', '生年四化', sihua.length
        ? sihua.map((item) => `${item.star}在${item.palace}化${item.mutagen}。${HUA[item.mutagen] ?? ''}`)
        : ['本盘没有标出生年四化。']),
      block('triad', '三方四正', [
        `以命宫${soul?.branch ?? ''}为起点，三方四正是${triad.map((palace) => `${palace.name}${palace.major.map((star) => star.name).join('') || '无主星'}`).join('、')}。`,
        sihua.some((item) => item.mutagen === '忌' && triad.some((palace) => palace.name === item.palace))
          ? '三方里带有化忌，相关的事要先处理纠结，再谈扩展。'
          : '三方没有生年化忌落宫，发展可以顺着主星的本性走，不必先设防。',
      ]),
      block('decadal', '当前大限', [
        limit
          ? `这一限落在${limit.name}，干支${chart.flow.decadalStem}${chart.flow.decadalBranch}，年龄大约${limit.decadal[0]}至${limit.decadal[1]}岁。${limit.major.length ? `主星${limit.major.map((star) => star.name).join('、')}。${MAJOR[limit.major[0]?.name ?? ''] ?? ''}` : '大限宫无主星，借对宫来看这十年的主题。'}`
          : '当前年龄没有对上大限宫。',
        chart.flow.decadalMutagen.length ? `大限四化看${chart.flow.decadalMutagen.join('、')}，只影响这一个大限，不改命宫原星。` : '',
      ]),
    ],
  };
}
