import type { RouteId } from './nav-data.ts';
import { SealMark } from './SealMark.tsx';

export function PageBanner({
  page,
  title,
  seal,
  lead,
  groupLabel,
  onHome,
  onGroup,
  testing,
}: {
  page: RouteId;
  title: string;
  seal: string;
  lead: string;
  groupLabel?: string;
  onHome: () => void;
  onGroup?: () => void;
  testing?: boolean;
}) {
  return (
    <header className="page-banner" data-banner="1" data-page={page}>
      <nav className="crumb" aria-label="面包屑">
        <button type="button" onClick={onHome}>首页</button>
        {groupLabel && onGroup && (
          <>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onGroup}>{groupLabel}</button>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span className="crumb-current">{title}</span>
      </nav>
      <h1 className="page-title serif">
        <span>{title}</span>
        <SealMark char={seal} />
        {testing && <i className="test-badge title-badge">测试中</i>}
      </h1>
      <p className="mast-lead">{lead}</p>
      <div className="page-rule" aria-hidden="true"><i /></div>
    </header>
  );
}
