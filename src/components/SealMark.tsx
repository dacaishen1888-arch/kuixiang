// Per-page seal marks: each page gets its own motif drawn as line art
// inside the red seal, keyed by the page's seal character.
import type { ReactElement } from 'react';

const MOTIFS: Record<string, ReactElement> = {
  // 八字 · 命 — compass ring with cross needles
  命: (<><circle cx="20" cy="17" r="9" /><path d="M20 8v18M11 17h18M20 12l2.5 5L20 22l-2.5-5z" /></>),
  // 紫微/星座 · 星 — star with orbit
  星: (<><path d="M20 6l2.6 7.4L30 16l-7.4 2.6L20 26l-2.6-7.4L10 16l7.4-2.6z" /><circle cx="20" cy="16" r="12.5" strokeDasharray="2.5 3.5" /></>),
  // 祈福 · 灯 — lantern
  灯: (<><path d="M20 4v4M14 8h12M15.5 8c-3 4-3 9 0 13h9c3-4 3-9 0-13M20 8v13M14 21h12M17 21v5M20 21v6M23 21v5" /><circle cx="20" cy="14.5" r="1.8" /></>),
  // 起名 · 名 — brush stroke
  名: (<><path d="M27 5c-4 6-9 10-15 13l-3 7 6-2c6-3 11-8 14-14zM10 28c6-1 13-1 20 1" /></>),
  // 解梦 · 梦 — crescent moon and star
  梦: (<><path d="M26 6a11 11 0 1 0 8 17A13 13 0 0 1 26 6z" /><path d="M29 8l.9 2.4L32.5 11l-2.6 1L29 14.5 28 12l-2.5-1 2.6-.6z" /></>),
  // 风水 · 宅 — house roof and door
  宅: (<><path d="M7 17L20 7l13 10M11 15v13h18V15M17 28v-8h6v8" /></>),
  // 黄历 · 历 — calendar page
  历: (<><rect x="9" y="9" width="22" height="20" rx="2" /><path d="M9 16h22M15 6v6M25 6v6M14 22h4M22 22h4" /></>),
  // 六爻 · 卦 — trigram lines
  卦: (<><path d="M11 10h18M11 16h7M22 16h7M11 22h18M11 28h7M22 28h7" /></>),
  // 灵签 · 签 — fortune stick in tube
  签: (<><path d="M20 4v14M16 7l4 3 4-3M13 18h14l-1.5 12h-11zM13 24h14" /></>),
  // 姻缘 · 缘 — interlocked rings
  缘: (<><circle cx="15" cy="18" r="8" /><circle cx="25" cy="18" r="8" /></>),
  // 梅花 · 梅 — plum blossom
  梅: (<><circle cx="20" cy="11" r="4.5" /><circle cx="27.5" cy="16.5" r="4.5" /><circle cx="24.5" cy="25" r="4.5" /><circle cx="15.5" cy="25" r="4.5" /><circle cx="12.5" cy="16.5" r="4.5" /></>),
  // 大六壬 · 壬 — waves
  壬: (<><path d="M7 13c4-4 8-4 13 0s9 4 13 0M7 20c4-4 8-4 13 0s9 4 13 0M7 27c4-4 8-4 13 0s9 4 13 0" /></>),
  // 小六壬 · 课 — six positions ring
  课: (<><circle cx="20" cy="18" r="11" /><circle cx="20" cy="7" r="1.6" /><circle cx="29.5" cy="12.5" r="1.6" /><circle cx="29.5" cy="23.5" r="1.6" /><circle cx="20" cy="29" r="1.6" /><circle cx="10.5" cy="23.5" r="1.6" /><circle cx="10.5" cy="12.5" r="1.6" /><circle cx="20" cy="18" r="2.4" /></>),
  // 择日 · 日 — sun
  日: (<><circle cx="20" cy="18" r="6.5" /><path d="M20 5v4M20 27v4M7 18h4M29 18h4M11 9l2.8 2.8M26.2 24.2L29 27M29 9l-2.8 2.8M13.8 24.2L11 27" /></>),
  // 生辰 · 生 — sprout
  生: (<><path d="M20 30V17M20 17c0-5-4-8-10-8 0 6 4 9 10 8zM20 14c0-5 4-8 10-8 0 6-4 9-10 8z" /></>),
  // 相术 · 相 — palm lines
  相: (<><path d="M13 29V13a2.5 2.5 0 0 1 5 0V10a2.5 2.5 0 0 1 5 0v2a2.5 2.5 0 0 1 5 0v9c0 6-3 9-8 9s-7-2-7-6zM16 21c3-2 6-2 9 0" /></>),
  // 奇门 · 门 — gate
  门: (<><path d="M9 30V10h22v20M9 15h22M20 15v15M15 22h.1M25 22h.1" /></>),
  // 心斋 · 斋 — breathing circle
  斋: (<><circle cx="20" cy="18" r="11" /><circle cx="20" cy="18" r="6" strokeDasharray="2.5 3" /><circle cx="20" cy="18" r="1.6" /></>),
  // 术数 · 术 — taiji
  术: (<><circle cx="20" cy="18" r="11.5" /><path d="M20 6.5a5.75 5.75 0 0 1 0 11.5 5.75 5.75 0 0 0 0 11.5" /><circle cx="20" cy="12.2" r="1.5" /><circle cx="20" cy="23.8" r="1.5" /></>),
  // 塔罗 · 牌 — cards fan
  牌: (<><rect x="8" y="11" width="13" height="19" rx="2" transform="rotate(-10 14 20)" /><rect x="19" y="8" width="13" height="19" rx="2" transform="rotate(8 25 17)" /><path d="M25.5 13l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" /></>),
  // 观象入微 · 微 — concentric ripple
  微: (<><circle cx="20" cy="18" r="2" /><circle cx="20" cy="18" r="6" /><circle cx="20" cy="18" r="10.5" strokeDasharray="3 3.5" /></>),
  六: (<><path d="M11 9h18M11 15h7M22 15h7M11 21h18M11 27h7M22 27h7" /></>),
  奇: (<><circle cx="20" cy="18" r="11" /><path d="M20 7v22M9 18h22" strokeDasharray="3 3" /></>),
  大: (<><circle cx="20" cy="18" r="11.5" /><path d="M13 25c4-6 10-6 14 0M20 10v15" /></>),
  小: (<><circle cx="20" cy="18" r="6" /><circle cx="20" cy="18" r="11" strokeDasharray="2.5 3.5" /></>),
  档: (<><rect x="10" y="8" width="20" height="22" rx="2" /><path d="M15 15h10M15 21h10M15 27h6" /></>),
  户: (<><circle cx="20" cy="13" r="5" /><path d="M9 30c2-6 6-9 11-9s9 3 11 9" /></>),
  引: (<><path d="M12 28L28 12M28 12h-9M28 12v9" /></>),
  筹: (<><circle cx="20" cy="18" r="11" /><rect x="16.5" y="14.5" width="7" height="7" /></>),
  案: (<><path d="M8 24h24M12 24v6M28 24v6M14 24c0-6 3-10 6-13 3 3 6 7 6 13" /></>),
  卜: (<><path d="M20 6v24M20 14l9-5M20 20l-8-4" /></>),
  堂: (<><path d="M7 14l13-7 13 7M11 14v12M20 14v12M29 14v12M8 30h24" /></>),
  象: (<><circle cx="20" cy="18" r="11.5" /><path d="M20 6.5v23M12 13h6M22 13h6M12 23h6M22 23h6" /></>),
  // 揆象 brand — bagua-ish mark
  揆: (<><circle cx="20" cy="18" r="11.5" /><path d="M20 6.5v23M12 13h6M22 13h6M12 23h6M22 23h6" /></>),
};

export function SealMark({ char, className }: { char: string; className?: string }) {
  const motif = MOTIFS[char] ?? MOTIFS['揆'];
  return (
    <span className={`seal-mark${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg viewBox="0 0 40 36" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {motif}
      </svg>
      <b>{char}</b>
    </span>
  );
}
