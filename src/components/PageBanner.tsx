import type { RouteId } from './nav-data.ts';
import { NavGlyph } from './NavGlyph.tsx';
import { SceneSlot } from './PageScene.tsx';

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
    <header className="page-banner" data-banner="1" data-scene={page}>
      <SceneSlot id={page} />
      <div className="page-banner-copy">
        <div className="page-banner-meta">
          <span className="mast-mark" aria-hidden="true"><NavGlyph id={page} size={32} /></span>
          <nav className="crumb" aria-label="面包屑">
            <button type="button" onClick={onHome}>首页</button>
            {groupLabel && onGroup && (
              <>
                <span aria-hidden="true">/</span>
                <button type="button" onClick={onGroup}>{groupLabel}</button>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>
          <span className="title-seal" aria-hidden="true">{seal}</span>
        </div>
        <h1 className="page-title serif">{title}{testing && <i className="test-badge title-badge">测试中</i>}</h1>
        <p className="mast-lead">{lead}</p>
      </div>
    </header>
  );
}
