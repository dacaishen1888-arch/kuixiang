import { Solar } from 'lunar-javascript';

export type CivilTime = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

export type Dun = '阳' | '阴';
export type Yuan = '上元' | '中元' | '下元';

export type QimenPalace = {
  palace: number;
  name: string;
  direction: string;
  branches: string[];
  earthStem: string;
  heavenStems: string[];
  star: string;
  starExtra: string;
  door: string;
  god: string;
  kong: string[];
  horse: boolean;
  dayHorse: boolean;
  leadStar: boolean;
  leadDoor: boolean;
};

export type QimenPattern = {
  name: string;
  luck: '吉' | '凶' | '注';
  detail: string;
};

export type QimenChart = {
  dun: Dun;
  yuan: Yuan;
  ju: number;
  label: string;
  jieqi: string;
  futou: string;
  xunShou: string;
  xunKong: string;
  zhiFu: string;
  zhiShi: string;
  hourGanZhi: string;
  dayGanZhi: string;
  horseHour: string;
  horseDay: string;
  palaces: QimenPalace[];
  patterns: QimenPattern[];
  school: string;
};

const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const STEM_ORDER = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];
const RING = [1, 8, 3, 4, 9, 2, 7, 6];
const STAR: Record<number, string> = {
  1: '天蓬', 2: '天芮', 3: '天冲', 4: '天辅', 5: '天禽', 6: '天心', 7: '天柱', 8: '天任', 9: '天英',
};
const DOOR: Record<number, string> = {
  1: '休', 2: '死', 3: '伤', 4: '杜', 6: '开', 7: '惊', 8: '生', 9: '景',
};
const GOD_YANG = ['值符', '腾蛇', '太阴', '六合', '勾陈', '朱雀', '九地', '九天'];
const GOD_YIN = ['值符', '腾蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'];
const META: Record<number, { name: string; direction: string; branches: string[] }> = {
  1: { name: '坎', direction: '北', branches: ['子'] },
  2: { name: '坤', direction: '西南', branches: ['未', '申'] },
  3: { name: '震', direction: '东', branches: ['卯'] },
  4: { name: '巽', direction: '东南', branches: ['辰', '巳'] },
  5: { name: '中', direction: '中', branches: [] },
  6: { name: '乾', direction: '西北', branches: ['戌', '亥'] },
  7: { name: '兑', direction: '西', branches: ['酉'] },
  8: { name: '艮', direction: '东北', branches: ['丑', '寅'] },
  9: { name: '离', direction: '南', branches: ['午'] },
};
const ZHI_PALACE: Record<string, number> = {
  子: 1, 丑: 8, 寅: 8, 卯: 3, 辰: 4, 巳: 4, 午: 9, 未: 2, 申: 2, 酉: 7, 戌: 6, 亥: 6,
};
const JIA_YI: Record<string, string> = {
  甲子: '戊', 甲戌: '己', 甲申: '庚', 甲午: '辛', 甲辰: '壬', 甲寅: '癸',
};
const YANG: Record<string, [number, number, number]> = {
  冬至: [1, 7, 4], 小寒: [2, 8, 5], 大寒: [3, 9, 6], 立春: [8, 5, 2],
  雨水: [9, 6, 3], 惊蛰: [1, 7, 4], 春分: [3, 9, 6], 清明: [4, 1, 7],
  谷雨: [5, 2, 8], 立夏: [4, 1, 7], 小满: [5, 2, 8], 芒种: [6, 3, 9],
};
const YIN: Record<string, [number, number, number]> = {
  夏至: [9, 3, 6], 小暑: [8, 2, 5], 大暑: [7, 1, 4], 立秋: [2, 5, 8],
  处暑: [1, 4, 7], 白露: [9, 3, 6], 秋分: [7, 1, 4], 寒露: [6, 9, 3],
  霜降: [5, 8, 2], 立冬: [6, 9, 3], 小雪: [5, 8, 2], 大雪: [4, 7, 1],
};
const XUNS = [
  { head: '甲子', kong: '戌亥' },
  { head: '甲戌', kong: '申酉' },
  { head: '甲申', kong: '午未' },
  { head: '甲午', kong: '辰巳' },
  { head: '甲辰', kong: '寅卯' },
  { head: '甲寅', kong: '子丑' },
];
const JIAZI = [
  '甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未', '壬申', '癸酉',
  '甲戌', '乙亥', '丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未',
  '甲申', '乙酉', '丙戌', '丁亥', '戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳',
  '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥', '庚子', '辛丑', '壬寅', '癸卯',
  '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥', '壬子', '癸丑',
  '甲寅', '乙卯', '丙辰', '丁巳', '戊午', '己未', '庚申', '辛酉', '壬戌', '癸亥',
];
const TOMB: Record<string, number> = { 乙: 2, 丙: 6, 戊: 6, 丁: 8, 己: 8 };
const STRIKE: Record<string, number> = { 戊: 3, 己: 2, 庚: 8, 辛: 9, 壬: 4, 癸: 4 };
const DOOR_EL: Record<string, string> = { 休: '水', 生: '土', 伤: '木', 杜: '木', 景: '火', 死: '土', 惊: '金', 开: '金' };
const PALACE_EL: Record<number, string> = { 1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const AUSPICIOUS_DOORS = new Set(['开', '休', '生']);

function ringIndex(palace: number): number {
  return RING.indexOf(palace);
}

function yuanOf(branch: string): Yuan {
  if ('子午卯酉'.includes(branch)) return '上元';
  if ('寅申巳亥'.includes(branch)) return '中元';
  return '下元';
}

function xunOf(ganZhi: string): { head: string; kong: string; yi: string } {
  const index = JIAZI.indexOf(ganZhi);
  const bucket = index < 0 ? 0 : Math.floor(index / 10);
  const xun = XUNS[bucket] ?? XUNS[0];
  return { head: xun.head, kong: xun.kong, yi: JIA_YI[xun.head] ?? '戊' };
}

function horseBranch(branch: string): string {
  if ('申子辰'.includes(branch)) return '寅';
  if ('寅午戌'.includes(branch)) return '申';
  if ('巳酉丑'.includes(branch)) return '亥';
  return '巳';
}

function earthPlate(dun: Dun, ju: number): Record<number, string> {
  const plate: Record<number, string> = {};
  for (let i = 0; i < 9; i++) {
    const palace = dun === '阳' ? ((ju - 1 + i) % 9) + 1 : ((ju - 1 - i + 90) % 9) + 1;
    plate[palace] = STEM_ORDER[i] ?? '戊';
  }
  return plate;
}

function stemPalace(plate: Record<number, string>, stem: string): number {
  if (plate[5] === stem) return 2;
  for (let p = 1; p <= 9; p++) {
    if (plate[p] === stem) return p;
  }
  return 2;
}

export function chartQimen(time: CivilTime): QimenChart {
  const noon = Solar.fromYmdHms(time.year, time.month, time.day, 12, 0, 0);
  let cursor = noon;
  for (let i = 0; i < 6; i++) {
    const gz = cursor.getLunar().getDayInGanZhi();
    if (gz.startsWith('甲') || gz.startsWith('己')) break;
    cursor = cursor.next(-1);
  }
  const futouGz = cursor.getLunar().getDayInGanZhi();
  const futouEnd = Solar.fromYmdHms(cursor.getYear(), cursor.getMonth(), cursor.getDay(), 23, 59, 0);
  const jieqi = futouEnd.getLunar().getPrevJieQi().getName();
  const yuan = yuanOf(futouGz[1] ?? '子');
  const yangRow = YANG[jieqi];
  const yinRow = YIN[jieqi];
  if (!yangRow && !yinRow) throw new Error(`无法为节气「${jieqi}」定局`);
  const dun: Dun = yangRow ? '阳' : '阴';
  const row = (yangRow ?? yinRow) as [number, number, number];
  const ju = row[yuan === '上元' ? 0 : yuan === '中元' ? 1 : 2];

  const solar = Solar.fromYmdHms(time.year, time.month, time.day, time.hour, time.minute, 0);
  const ec = solar.getLunar().getEightChar();
  ec.setSect(2);
  const hourGanZhi = ec.getTime();
  const dayGanZhi = ec.getDay();
  const xun = xunOf(hourGanZhi);
  const plate = earthPlate(dun, ju);
  const hourStem = hourGanZhi[0] === '甲' ? xun.yi : (hourGanZhi[0] ?? '甲');
  const instrumentPalace = Object.entries(plate).find(([, stem]) => stem === xun.yi)?.[0];
  const instrument = Number(instrumentPalace ?? 5);
  const leadHome = instrument === 5 ? 2 : instrument;
  const zhiFu = instrument === 5 ? '天芮' : (STAR[instrument] ?? '天芮');
  const zhiShi = instrument === 5 ? '死' : (DOOR[instrument] ?? '死');
  const starTarget = stemPalace(plate, hourStem);
  const doorTarget = ZHI_PALACE[hourGanZhi[1] ?? '子'] ?? 1;
  const starOffset = (ringIndex(starTarget) - ringIndex(leadHome) + 8) % 8;
  const doorHome = instrument === 5 ? 2 : instrument;
  const doorOffset = (ringIndex(doorTarget) - ringIndex(doorHome) + 8) % 8;

  const heaven: Record<number, string[]> = {};
  const starAt: Record<number, string> = {};
  const extraAt: Record<number, string> = {};
  const doorAt: Record<number, string> = {};
  for (const palace of RING) {
    heaven[palace] = [];
    starAt[palace] = '';
    extraAt[palace] = '';
    doorAt[palace] = '';
  }
  for (const palace of RING) {
    const dest = RING[(ringIndex(palace) + starOffset) % 8] ?? palace;
    heaven[dest].push(plate[palace] ?? '');
    starAt[dest] = STAR[palace] ?? '';
  }
  const centerDest = RING[(ringIndex(2) + starOffset) % 8] ?? 2;
  heaven[centerDest].push(plate[5] ?? '');
  extraAt[centerDest] = '天禽';
  for (const palace of RING) {
    const dest = RING[(ringIndex(palace) + doorOffset) % 8] ?? palace;
    doorAt[dest] = DOOR[palace] ?? '';
  }
  const gods = dun === '阳' ? GOD_YANG : GOD_YIN;
  const godDir = dun === '阳' ? 1 : -1;
  const godAt: Record<number, string> = {};
  const godStart = ringIndex(starTarget);
  for (let i = 0; i < 8; i++) {
    const palace = RING[(godStart + godDir * i + 80) % 8] ?? 1;
    godAt[palace] = gods[i] ?? '';
  }

  const hourHorse = horseBranch(hourGanZhi[1] ?? '子');
  const dayHorse = horseBranch(dayGanZhi[1] ?? '子');
  const kongBranches = xun.kong.split('');
  const palaces: QimenPalace[] = [];
  for (let palace = 1; palace <= 9; palace++) {
    const meta = META[palace] ?? META[5];
    if (palace === 5) {
      palaces.push({
        palace,
        name: meta.name,
        direction: meta.direction,
        branches: [],
        earthStem: plate[5] ?? '',
        heavenStems: [],
        star: '天禽',
        starExtra: '',
        door: '',
        god: '',
        kong: [],
        horse: false,
        dayHorse: false,
        leadStar: false,
        leadDoor: false,
      });
      continue;
    }
    palaces.push({
      palace,
      name: meta.name,
      direction: meta.direction,
      branches: meta.branches,
      earthStem: plate[palace] ?? '',
      heavenStems: heaven[palace] ?? [],
      star: starAt[palace] ?? '',
      starExtra: extraAt[palace] ?? '',
      door: doorAt[palace] ?? '',
      god: godAt[palace] ?? '',
      kong: meta.branches.filter((b) => kongBranches.includes(b)),
      horse: meta.branches.includes(hourHorse),
      dayHorse: meta.branches.includes(dayHorse),
      leadStar: palace === starTarget,
      leadDoor: palace === doorTarget,
    });
  }

  const patterns = detectPatterns(palaces, starOffset, doorOffset);
  return {
    dun,
    yuan,
    ju,
    label: `${dun}遁${yuan}${CN[ju]}局`,
    jieqi,
    futou: futouGz,
    xunShou: xun.head,
    xunKong: xun.kong,
    zhiFu,
    zhiShi: `${zhiShi}门`,
    hourGanZhi,
    dayGanZhi,
    horseHour: hourHorse,
    horseDay: dayHorse,
    palaces,
    patterns,
    school: '时家转盘，拆补定局。符头（当日或向前最近的甲、己日）所在节气定局，五天不拆。中宫寄坤二宫，天禽随天芮。旬首取时辰。阳遁八神用勾陈、朱雀，阴遁用白虎、玄武。',
  };
}

const PAIRS: { name: string; luck: '吉' | '凶'; heaven: string; earth: string }[] = [
  { name: '青龙返首', luck: '吉', heaven: '戊', earth: '丙' },
  { name: '飞鸟跌穴', luck: '吉', heaven: '丙', earth: '戊' },
  { name: '青龙逃走', luck: '凶', heaven: '乙', earth: '辛' },
  { name: '白虎猖狂', luck: '凶', heaven: '辛', earth: '乙' },
  { name: '朱雀投江', luck: '凶', heaven: '丁', earth: '癸' },
  { name: '腾蛇夭矫', luck: '凶', heaven: '癸', earth: '丁' },
  { name: '太白入荧', luck: '凶', heaven: '庚', earth: '丙' },
  { name: '荧入太白', luck: '凶', heaven: '丙', earth: '庚' },
  { name: '大格', luck: '凶', heaven: '庚', earth: '癸' },
  { name: '小格', luck: '凶', heaven: '庚', earth: '壬' },
  { name: '刑格', luck: '凶', heaven: '庚', earth: '己' },
];

function detectPatterns(palaces: QimenPalace[], starOffset: number, doorOffset: number): QimenPattern[] {
  const found: QimenPattern[] = [];
  const cells = palaces.filter((p) => p.palace !== 5);
  for (const pair of PAIRS) {
    const hit = cells.find((p) => p.heavenStems.includes(pair.heaven) && p.earthStem === pair.earth);
    if (hit) found.push({ name: pair.name, luck: pair.luck, detail: `${hit.name}宫 天盘${pair.heaven}加地盘${pair.earth}` });
  }
  const lead = cells.find((p) => p.leadDoor);
  if (lead) {
    const qi = lead.heavenStems.find((s) => '乙丙丁'.includes(s));
    if (qi && AUSPICIOUS_DOORS.has(lead.door)) {
      found.push({ name: '三奇得使', luck: '吉', detail: `${lead.name}宫 天盘${qi}临${lead.door}门` });
    } else if (qi) {
      found.push({ name: '三奇临值使', luck: '注', detail: `${lead.name}宫 天盘${qi}临${lead.door}门，门非开休生` });
    }
  }
  for (const cell of cells) {
    for (const stem of cell.heavenStems) {
      if (TOMB[stem] === cell.palace) {
        found.push({ name: '入墓', luck: '凶', detail: `天盘${stem}入${cell.name}宫` });
      }
      if (STRIKE[stem] === cell.palace) {
        found.push({ name: '击刑', luck: '凶', detail: `天盘${stem}击刑于${cell.name}宫` });
      }
    }
    if (cell.door && KE[PALACE_EL[cell.palace] ?? '土'] === DOOR_EL[cell.door]) {
      found.push({ name: '门迫', luck: '凶', detail: `${cell.name}宫${PALACE_EL[cell.palace]}克${cell.door}门` });
    }
  }
  if (starOffset === 0) found.push({ name: '九星伏吟', luck: '凶', detail: '值符未离本位' });
  if (doorOffset === 0) found.push({ name: '八门伏吟', luck: '凶', detail: '值使未离本位' });
  if (starOffset === 4) found.push({ name: '九星反吟', luck: '凶', detail: '九星落到对宫' });
  if (doorOffset === 4) found.push({ name: '八门反吟', luck: '凶', detail: '八门落到对宫' });
  return found;
}

export const QIMEN_GRID = [4, 9, 2, 3, 5, 7, 8, 1, 6];
