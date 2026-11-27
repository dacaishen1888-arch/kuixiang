export type NameGender = 'm' | 'f' | 'u';

export type NameChar = { ch: string; gender: NameGender };

const MALE =
  '承宇恒睿哲远航博文轩浩然墨鸣峻峰岩川林柏松桐楠槐森泽霖辰朗昭晖衡毅弘修齐敬止守真致源望舒景行知安石予怀瑾书清越晏如季白明哲嘉树思若愚正心方舟野岳亭澜深俊彦素言念和志维纲建元启振旭东朝阳子一木国德宁远修业纲维';
const FEMALE =
  '婉清予安书宁嘉禾然欢悦瑶仪妍澜歌真意月如越秋晓露霜雪溪润涵澄澈淳云岚芷若兰芝薇蓉莉荷莲菊梅竹柳棠杉晴姝静昕念惜晚初夏半和宜柔雅淑慧敏怡欣菲玲琪璇瑾瑜蓓芊芮茗茜芙蕊荷';
const EITHER =
  '平心白可年方正中立衡度思修敬若水如山扬承恒晏致源舒怀守真弘树季墨轩浩哲辰朗昭星江河湖潭波涛海天光风和行生立言知远明文章景望川林一清安宁予书然月溪涵澄云柳';

function unique(text: string): string[] {
  return [...new Set([...text])];
}

export const NAME_CHARS: NameChar[] = (() => {
  const gender = new Map<string, NameGender>();
  for (const ch of unique(MALE)) gender.set(ch, 'm');
  for (const ch of unique(FEMALE)) {
    gender.set(ch, gender.has(ch) ? 'u' : 'f');
  }
  for (const ch of unique(EITHER)) gender.set(ch, gender.has(ch) ? 'u' : 'u');
  return [...gender.entries()].map(([ch, g]) => ({ ch, gender: g }));
})();

export function charsFor(gender: 'male' | 'female'): NameChar[] {
  const want = gender === 'male' ? 'm' : 'f';
  return NAME_CHARS.filter((item) => item.gender === want || item.gender === 'u');
}
