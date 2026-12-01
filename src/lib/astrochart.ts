import { Body, EclipticLongitude, SiderealTime, SunPosition } from 'astronomy-engine';
import { block, type Reading } from './reading.ts';

const SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const BODIES = [Body.Sun, Body.Moon, Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn, Body.Uranus, Body.Neptune, Body.Pluto];
const NAMES = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星'];

export type HouseSystem = 'placidus' | 'whole';
export type PlanetPlace = { name: string; lon: number; sign: string; house: number };
export type AspectHit = { a: string; b: string; name: string; orb: number };
export type NatalChart = { planets: PlanetPlace[]; asc: number; mc: number; houses: number[]; aspects: AspectHit[]; system: HouseSystem };

const LAT: Record<string, number> = {
  beijing: 39.9, tianjin: 39.13, shanghai: 31.23, chongqing: 29.56, shijiazhuang: 38.04, tangshan: 39.63,
  taiyuan: 37.87, hohhot: 40.84, shenyang: 41.8, dalian: 38.91, changchun: 43.88, harbin: 45.75,
  nanjing: 32.06, suzhou: 31.3, wuxi: 31.57, hangzhou: 30.27, ningbo: 29.87, wenzhou: 28.0,
  hefei: 31.82, fuzhou: 26.07, xiamen: 24.48, nanchang: 28.68, jinan: 36.65, qingdao: 36.07,
  yantai: 37.46, zhengzhou: 34.75, luoyang: 34.62, wuhan: 30.59, yichang: 30.69, changsha: 28.23,
  guangzhou: 23.13, shenzhen: 22.54, zhuhai: 22.27, foshan: 23.02, dongguan: 23.02, shantou: 23.35,
  nanning: 22.82, guilin: 25.27, haikou: 20.04, sanya: 18.25, chengdu: 30.67, mianyang: 31.47,
  guiyang: 26.65, kunming: 25.04, dali: 25.6, lhasa: 29.65, xian: 34.26, lanzhou: 36.06,
  xining: 36.62, yinchuan: 38.47, urumqi: 43.83, kashgar: 39.47, hongkong: 22.32, macau: 22.2,
  taipei: 25.03, kaohsiung: 22.63,
};

export function cityLatitude(id: string | null): number {
  if (!id) return 35;
  return LAT[id] ?? 35;
}

function norm(deg: number): number {
  return (deg % 360 + 360) % 360;
}
function signOf(lon: number): string {
  return SIGNS[Math.floor(norm(lon) / 30)] ?? '白羊';
}

function ascendant(ramc: number, lat: number, eps = 23.439291): number {
  const r = (ramc * Math.PI) / 180;
  const e = (eps * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  const y = Math.cos(r);
  const x = -(Math.sin(r) * Math.cos(e) + Math.tan(p) * Math.sin(e));
  return norm((Math.atan2(y, x) * 180) / Math.PI);
}

function midheaven(ramc: number, eps = 23.439291): number {
  const r = (ramc * Math.PI) / 180;
  const e = (eps * Math.PI) / 180;
  return norm((Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(e)) * 180) / Math.PI);
}

function eclipticFrom(ra: number, dec: number, eps: number): number {
  const y = Math.sin(ra) * Math.cos(eps) + Math.tan(dec) * Math.sin(eps);
  return norm((Math.atan2(y, Math.cos(ra)) * 180) / Math.PI);
}

function placidusCusps(ramcDeg: number, latDeg: number, asc: number, mc: number, epsDeg = 23.439291): number[] {
  const deg = Math.PI / 180;
  const ramc = ramcDeg * deg;
  const lat = Math.max(-66, Math.min(66, latDeg)) * deg;
  const eps = epsDeg * deg;
  function pole(offset: number): number {
    let ra = ramc + offset;
    for (let i = 0; i < 30; i++) {
      const dec = Math.atan(Math.sin(ra) * Math.tan(eps));
      const ad = Math.asin(Math.max(-1, Math.min(1, Math.tan(lat) * Math.tan(dec))));
      ra = ramc + offset + ad;
    }
    const dec = Math.atan(Math.sin(ra) * Math.tan(eps));
    return eclipticFrom(ra, dec, eps);
  }
  const q = Math.PI / 2;
  const houses = Array.from({ length: 12 }, () => 0);
  houses[0] = asc;
  houses[9] = mc;
  houses[3] = norm(mc + 180);
  houses[6] = norm(asc + 180);
  houses[10] = pole(q / 3);
  houses[11] = pole((q * 2) / 3);
  houses[1] = pole(Math.PI - (q * 2) / 3);
  houses[2] = pole(Math.PI - q / 3);
  houses[4] = norm((houses[10] ?? 0) + 180);
  houses[5] = norm((houses[11] ?? 0) + 180);
  houses[7] = norm((houses[1] ?? 0) + 180);
  houses[8] = norm((houses[2] ?? 0) + 180);
  return houses;
}

function houseOf(lon: number, houses: number[], system: HouseSystem, asc: number): number {
  if (system === 'whole') {
    const start = Math.floor(asc / 30) * 30;
    return (Math.floor(norm(lon - start) / 30) + 1);
  }
  for (let i = 0; i < 12; i++) {
    const a = houses[i] ?? 0;
    const b = houses[(i + 1) % 12] ?? 0;
    const span = norm(b - a);
    if (norm(lon - a) < (span === 0 ? 30 : span)) return i + 1;
  }
  return 1;
}

const ASPECTS: [string, number][] = [['合', 0], ['六合', 60], ['刑', 90], ['拱', 120], ['冲', 180]];

export function natalChart(date: Date, longitude: number, latitude: number, system: HouseSystem = 'whole'): NatalChart {
  const gst = SiderealTime(date) * 15;
  const ramc = norm(gst + longitude);
  const asc = ascendant(ramc, latitude);
  const mc = midheaven(ramc);
  const houses = system === 'whole'
    ? Array.from({ length: 12 }, (_, i) => norm(Math.floor(asc / 30) * 30 + i * 30))
    : placidusCusps(ramc, latitude, asc, mc);
  const planets = BODIES.map((body, index) => {
    const lon = norm(body === Body.Sun ? SunPosition(date).elon : EclipticLongitude(body, date));
    return { name: NAMES[index] ?? '星', lon, sign: signOf(lon), house: houseOf(lon, houses, system, asc) };
  });
  const aspects: AspectHit[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const left = planets[i];
      const right = planets[j];
      if (!left || !right) continue;
      const gap = Math.abs(norm(left.lon - right.lon));
      const delta = gap > 180 ? 360 - gap : gap;
      for (const [name, angle] of ASPECTS) {
        const orb = Math.abs(delta - angle);
        if (orb <= 6) aspects.push({ a: left.name, b: right.name, name, orb: Math.round(orb * 10) / 10 });
      }
    }
  }
  return { planets, asc, mc, houses, aspects, system };
}

export function readNatal(chart: NatalChart): Reading {
  const sun = chart.planets[0];
  const moon = chart.planets[1];
  return {
    blocks: [
      block('places', '落座落宫', chart.planets.map((item) => `${item.name}在${item.sign}，第 ${item.house} 宫。`)),
      block('aspects', '相位', chart.aspects.length
        ? chart.aspects.slice(0, 8).map((item) => `${item.a}与${item.b}${item.name}，容许度 ${item.orb}°。`)
        : ['主要相位容许度 6° 内没有成相。']),
      block('remedy', '化解与趋避', [
        `为什么：太阳在${sun?.sign ?? '—'}第${sun?.house ?? '—'}宫，月亮在${moon?.sign ?? '—'}第${moon?.house ?? '—'}宫，上升${Math.round(chart.asc)}°。怎么做：白天做完太阳所在宫的一件事，晚上少做不能反悔的决定。`,
        '上升是别人先看见的样子，天顶是想被交付的位置。相位紧时先处理合与冲，六合与拱可以后做。',
      ]),
    ],
  };
}
