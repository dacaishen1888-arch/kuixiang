import type { ReactNode } from 'react';

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 3.2 28.8 16 16 28.8 3.2 16Z" fill="none" stroke="#c4a46a" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="3.1" fill="#c4492c" />
    </svg>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      {children}
    </svg>
  );
}

export function IconDesk() {
  return <Icon><path d="M3 12.5h12M4 12.5V5.5h10v7M6 15.5h6" /></Icon>;
}
export function IconBazi() {
  return <Icon><path d="M4 3.5v11M8 3.5v11M12 3.5v11M14 3.5v11" /></Icon>;
}
export function IconZiwei() {
  return <Icon><circle cx="9" cy="9" r="2.2" /><circle cx="9" cy="9" r="6.2" /><path d="M9 2.8v2.2M9 13v2.2M2.8 9h2.2M13 9h2.2" /></Icon>;
}
export function IconQimen() {
  return <Icon><path d="M3 3h12v12H3zM7 3v12M11 3v12M3 7h12M3 11h12" /></Icon>;
}
export function IconCompass() {
  return <Icon><circle cx="9" cy="9" r="6.2" /><path d="M9 4.2l1.6 5.2L9 13.8 7.4 9.4 9 4.2z" /></Icon>;
}
export function IconAlmanac() {
  return <Icon><path d="M4 4.5h10v10H4zM4 7.5h10M7 3.2v2.4M11 3.2v2.4" /></Icon>;
}
export function IconName() {
  return <Icon><path d="M6 3.2h6v11.6H6zM8 6.2h2M8 8.6h2" /></Icon>;
}
