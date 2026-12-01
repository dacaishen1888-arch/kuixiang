declare module 'lunar-javascript' {
  export const Solar: {
    fromYmdHms: (
      year: number,
      month: number,
      day: number,
      hour: number,
      minute: number,
      second: number,
    ) => SolarDate;
  };
  export const Lunar: {
    fromYmdHms: (
      year: number,
      month: number,
      day: number,
      hour: number,
      minute: number,
      second: number,
    ) => LunarDate;
  };

  interface SolarDate {
    getYear: () => number;
    getMonth: () => number;
    getDay: () => number;
    getHour: () => number;
    getMinute: () => number;
    getWeek: () => number;
    getLunar: () => LunarDate;
    next: (days: number) => SolarDate;
    toYmd: () => string;
    toYmdHms: () => string;
    getFestivals: () => string[];
    getOtherFestivals: () => string[];
  }

  interface JieQi {
    getName: () => string;
    getSolar: () => SolarDate;
  }

  interface LunarTime {
    getGanZhi: () => string;
    getZhi: () => string;
    getTianShenLuck: () => string;
    getYi: () => string[];
    getJi: () => string[];
    getMinHm: () => string;
    getMaxHm: () => string;
  }

  interface EightChar {
    setSect: (sect: number) => void;
    getSect: () => number;
    getYear: () => string;
    getYearGan: () => string;
    getYearZhi: () => string;
    getYearHideGan: () => string[];
    getYearShiShenGan: () => string;
    getYearShiShenZhi: () => string[];
    getYearNaYin: () => string;
    getYearDiShi: () => string;
    getYearXunKong: () => string;
    getMonth: () => string;
    getMonthGan: () => string;
    getMonthZhi: () => string;
    getMonthHideGan: () => string[];
    getMonthShiShenGan: () => string;
    getMonthShiShenZhi: () => string[];
    getMonthNaYin: () => string;
    getMonthDiShi: () => string;
    getMonthXunKong: () => string;
    getDay: () => string;
    getDayGan: () => string;
    getDayZhi: () => string;
    getDayHideGan: () => string[];
    getDayShiShenGan: () => string;
    getDayShiShenZhi: () => string[];
    getDayNaYin: () => string;
    getDayDiShi: () => string;
    getDayXunKong: () => string;
    getTime: () => string;
    getTimeGan: () => string;
    getTimeZhi: () => string;
    getTimeHideGan: () => string[];
    getTimeShiShenGan: () => string;
    getTimeShiShenZhi: () => string[];
    getTimeNaYin: () => string;
    getTimeDiShi: () => string;
    getTimeXunKong: () => string;
    getYun: (gender: number, sect?: number) => Yun;
  }

  interface Yun {
    isForward: () => boolean;
    getStartYear: () => number;
    getStartMonth: () => number;
    getStartDay: () => number;
    getStartHour: () => number;
    getStartSolar: () => SolarDate;
    getDaYun: (n?: number) => DaYun[];
  }

  interface DaYun {
    getIndex: () => number;
    getStartYear: () => number;
    getEndYear: () => number;
    getStartAge: () => number;
    getEndAge: () => number;
    getGanZhi: () => string;
    getLiuNian: (n?: number) => LiuNian[];
  }

  interface LiuNian {
    getYear: () => number;
    getAge: () => number;
    getGanZhi: () => string;
  }

  interface LunarDate {
    getYear: () => number;
    getMonth: () => number;
    getDay: () => number;
    getYearInChinese: () => string;
    getMonthInChinese: () => string;
    getDayInChinese: () => string;
    getYearShengXiao: () => string;
    getDayInGanZhi: () => string;
    getEightChar: () => EightChar;
    getSolar: () => SolarDate;
    getDayYi: (sect?: number) => string[];
    getDayJi: (sect?: number) => string[];
    getPengZuGan: () => string;
    getPengZuZhi: () => string;
    getDayJiShen: () => string[];
    getDayXiongSha: () => string[];
    getDayChongDesc: () => string;
    getDaySha: () => string;
    getPositionCai: () => string;
    getPositionCaiDesc: () => string;
    getPositionXi: () => string;
    getPositionXiDesc: () => string;
    getPositionFu: () => string;
    getPositionFuDesc: () => string;
    getJieQi: () => string;
    getPrevJieQi: (wholeDay?: boolean) => JieQi;
    getNextJieQi: (wholeDay?: boolean) => JieQi;
    getDayTianShenLuck: () => string;
    getZhiXing: () => string;
    getFestivals: () => string[];
    getOtherFestivals: () => string[];
    getTimes: () => LunarTime[];
    toString: () => string;
  }
}
