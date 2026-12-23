const GOLD = '#E3C98D';

/** 圆环为天，竖线为圭表量尺，三爻为卦象，七点为北斗。 */
export function LogoMark({ size = 64 }: { size?: number; spin?: boolean }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g stroke={GOLD} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="32" cy="32" r="26.2" strokeWidth="2.7" />
        <path d="M22.5 4.2V59.8" strokeWidth="2.7" />
        <path d="M15.2 24H22.5M13.6 32H22.5M15.2 40H22.5" strokeWidth="1.8" />
        <path d="M29.2 24H49.2" strokeWidth="2.7" />
        <path d="M29.2 32H35.2M43.2 32H49.2" strokeWidth="2.7" />
        <path d="M29.2 40H49.2" strokeWidth="2.7" />
        <path d="M33 16.4L37.1 18.7L41.4 15.6L45.3 13.2L48.5 15.5L50.3 18.7L47.6 21.3" strokeWidth="0.95" />
      </g>
      <g fill={GOLD}>
        <circle cx="33" cy="16.4" r="1.15" />
        <circle cx="37.1" cy="18.7" r="1.15" />
        <circle cx="41.4" cy="15.6" r="1.15" />
        <circle cx="45.3" cy="13.2" r="1.25" />
        <circle cx="48.5" cy="15.5" r="1.15" />
        <circle cx="50.3" cy="18.7" r="1.15" />
        <circle cx="47.6" cy="21.3" r="1.15" />
      </g>
    </svg>
  );
}

export function LogoLockup({ mark = 40, name = '揆象' }: { mark?: number; name?: string }) {
  return (
    <span className="lockup">
      <LogoMark size={mark} />
      <span className="lockup-words">
        <strong className="serif">{name}</strong>
        <em>KUIXIANG</em>
      </span>
    </span>
  );
}

export function BrandCaption({ kicker, detail }: { kicker: string; detail: string }) {
  return (
    <div className="caption">
      <LogoMark size={22} />
      <b className="serif">揆象</b>
      <span>{kicker}</span>
      <span>{detail}</span>
    </div>
  );
}
