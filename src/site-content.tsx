import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyFaqOverrides, applyPageOverrides, applySiteName, fetchSiteOverrides, type LivePage, type SiteOverrides } from './lib/site-content.ts';
import { SITE_NAME, type SitePageId } from './lib/site.ts';

type SiteContentState = {
  name: string;
  overrides: SiteOverrides;
  page: (id: SitePageId) => LivePage;
  faq: Array<{ q: string; a: string }>;
};

const SiteContentContext = createContext<SiteContentState | null>(null);

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [overrides, setOverrides] = useState<SiteOverrides>({});
  useEffect(() => {
    let alive = true;
    void fetchSiteOverrides().then((next) => {
      if (alive) setOverrides(next);
    }).catch(() => { /* 读不到覆盖就继续用内置文案 */ });
    return () => { alive = false; };
  }, []);
  const value = useMemo<SiteContentState>(() => ({
    name: applySiteName(overrides),
    overrides,
    page: (id) => applyPageOverrides(id, overrides),
    faq: applyFaqOverrides(overrides),
  }), [overrides]);
  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent(): SiteContentState {
  return useContext(SiteContentContext) ?? {
    name: SITE_NAME,
    overrides: {},
    page: (id) => applyPageOverrides(id, {}),
    faq: applyFaqOverrides({}),
  };
}
