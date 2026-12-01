const PATHS: Record<string, string> = {
  bazi: 'M6 6v20M12 6v20M18 6v20M24 6v20M6 12h18',
  ziwei: 'M16 6a10 10 0 1 0 0 20 10 10 0 0 0 0-20M16 3v4M16 25v4M3 16h4M25 16h4',
  astro: 'M16 5l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z',
  match: 'M8 18c0-4 8-4 8 0s8 4 8 0M8 14c0-4 8-4 8 0M16 14c0-4 8-4 8 0',
  kline: 'M6 24V8M10 18v6M10 16v-4M16 20v4M16 14V8M22 18v6M22 12V8M26 22H6',
  liuyao: 'M6 8h20M8 14h7M17 14h7M6 20h20M8 26h7M17 26h7',
  meihua: 'M16 6c2 4 2 6 0 8-2-2-2-4 0-8M10 12c4 1 6 3 6 6-3-1-5-3-6-6M22 12c-4 1-6 3-6 6 3-1 5-3 6-6M16 26c-4-3-6-6-6-9 4 1 6 4 6 9 0-5 2-8 6-9 0 3-2 6-6 9',
  qimen: 'M6 6h20v20H6zM6 13h20M6 20h20M13 6v20M20 6v20',
  liuren: 'M16 4a12 12 0 1 0 .1 0M16 10a6 6 0 1 0 .1 0M16 4v6M22 8l-4 4',
  xiaoliuren: 'M8 24c2-8 6-12 8-12s6 4 8 12M8 16h16M12 10h8',
  lots: 'M10 6h12v20H10zM13 10h6M13 14h6M13 18h4',
  tarot: 'M9 5h10v22H9zM12 10h4M14 8v4M11 20h6',
  lenormand: 'M6 10h8v12H6zM12 8h8v12h-8zM18 12h8v12h-8',
  dreams: 'M8 18a6 6 0 0 1 6-6 5 5 0 0 1 9 2 4 4 0 0 1 1 8H8',
  almanac: 'M8 6h16v20H8zM8 12h16M12 4v4M20 4v4',
  zheri: 'M8 8h16M8 14h10M8 20h16M20 18l3 3 5-6',
  fengshui: 'M16 5l8 6v12H8V11zM16 14v8',
  naming: 'M10 6h12v20H10zM13 12h6M13 17h6',
  quiet: 'M16 6a10 10 0 1 0 .1 0M16 10a6 6 0 1 0 .1 0',
  lantern: 'M12 6h8M10 8h12l-1 12H11zM16 4v2M16 20v3',
};

export function NavGlyph({ id }: { id: string }) {
  return (
    <svg className="nav-glyph" viewBox="0 0 32 32" aria-hidden="true">
      <path d={PATHS[id] ?? 'M6 16h20M16 6v20'} />
    </svg>
  );
}
