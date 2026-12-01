export type Place = {
  id: string;
  name: string;
  region: string;
  level: string;
  longitude: number;
  latitude: number;
  py: string;
  ini: string;
};

type Row = [string, string, string, string, number, number, string, string];

/** 旧命例里用过的短 id，仍能对上新地名。 */
const LEGACY: Record<string, { id: string; latitude: number; longitude: number }> = {
  beijing: { id: '110000', latitude: 39.9, longitude: 116.41 },
  shanghai: { id: '310000', latitude: 31.23, longitude: 121.47 },
  tianjin: { id: '120000', latitude: 39.13, longitude: 117.2 },
  chongqing: { id: '500000', latitude: 29.56, longitude: 106.55 },
  guangzhou: { id: '440100', latitude: 23.13, longitude: 113.26 },
  shenzhen: { id: '440300', latitude: 22.54, longitude: 114.06 },
  urumqi: { id: '650100', latitude: 43.83, longitude: 87.62 },
  hongkong: { id: '810000', latitude: 22.32, longitude: 114.17 },
  macau: { id: '820000', latitude: 22.2, longitude: 113.54 },
  taipei: { id: '710100', latitude: 25.03, longitude: 121.56 },
};

let list: Place[] | null = null;
let loading: Promise<Place[]> | null = null;

function fromRows(rows: Row[]): Place[] {
  return rows.map(([id, name, region, level, longitude, latitude, py, ini]) => ({
    id, name, region, level, longitude, latitude, py, ini,
  }));
}

export function loadPlaces(): Promise<Place[]> {
  if (list) return Promise.resolve(list);
  if (!loading) {
    loading = import('../data/places.json').then((mod) => {
      const rows = (mod.default ?? mod) as Row[];
      list = fromRows(rows);
      return list;
    });
  }
  return loading;
}

export function placesLoaded(): Place[] {
  return list ?? [];
}

export function canonicalId(id: string | null): string | null {
  if (!id) return null;
  return LEGACY[id]?.id ?? id;
}

export function findPlace(id: string | null): Place | undefined {
  const code = canonicalId(id);
  if (!code || !list) return undefined;
  return list.find((place) => place.id === code);
}

export function placeLatitude(id: string | null): number {
  const found = findPlace(id);
  if (found) return found.latitude;
  if (id && LEGACY[id]) return LEGACY[id].latitude;
  return 35;
}

export function placeLongitude(id: string | null): number | null {
  const found = findPlace(id);
  if (found) return found.longitude;
  if (id && LEGACY[id]) return LEGACY[id].longitude;
  return null;
}

export function searchPlaces(query: string, limit = 40): Place[] {
  const source = list ?? [];
  const q = query.trim().toLowerCase().replace(/\s+/g, '');
  if (!q) return source.filter((place) => place.level !== '区县').slice(0, limit);
  const ranked: { rank: number; place: Place }[] = [];
  for (const place of source) {
    const name = place.name.toLowerCase();
    let rank = 9;
    if (name === q || place.py === q || place.ini === q) rank = 0;
    else if (name.startsWith(q) || place.py.startsWith(q) || place.ini.startsWith(q)) rank = 1;
    else if (name.includes(q) || place.py.includes(q) || place.ini.includes(q) || place.region.toLowerCase().includes(q)) rank = 2;
    if (rank < 9) ranked.push({ rank, place });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.place.name.length - b.place.name.length);
  return ranked.slice(0, limit).map((item) => item.place);
}

/** @deprecated 旧接口。新代码用 findPlace。 */
export function findCity(id: string | null): { id: string; name: string; region: string; longitude: number } | undefined {
  const place = findPlace(id);
  if (!place) return undefined;
  return { id: place.id, name: place.name, region: place.region, longitude: place.longitude };
}
