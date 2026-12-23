import { accountRequest } from './account-client.ts';
import { FAQ, SITE_NAME, sitePage, type SitePageId } from './site.ts';

export type SiteOverrides = Record<string, string>;

export type LivePage = {
  title: string;
  description: string;
  sections: Array<{ h: string; p: string[] }>;
};

export function applyPageOverrides(id: SitePageId, overrides: SiteOverrides): LivePage {
  const page = sitePage(id);
  return {
    title: overrides[`page.${id}.title`] ?? page.title,
    description: overrides[`page.${id}.description`] ?? page.description,
    sections: page.sections.map((section, i) => ({
      h: overrides[`page.${id}.section.${i}.h`] ?? section.h,
      p: section.p.map((paragraph, j) => overrides[`page.${id}.section.${i}.p.${j}`] ?? paragraph),
    })),
  };
}

export function applyFaqOverrides(overrides: SiteOverrides): Array<{ q: string; a: string }> {
  return FAQ.map((item, i) => ({
    q: overrides[`faq.${i}.q`] ?? item.q,
    a: overrides[`faq.${i}.a`] ?? item.a,
  }));
}

export function applySiteName(overrides: SiteOverrides): string {
  return overrides['site.name'] ?? SITE_NAME;
}

export async function fetchSiteOverrides(): Promise<SiteOverrides> {
  const prefixes = ['page.', 'faq.', 'site.'];
  const merged: SiteOverrides = {};
  await Promise.all(prefixes.map(async (prefix) => {
    const result = await accountRequest<{ content: Record<string, string> }>(`/api/content?prefix=${encodeURIComponent(prefix)}`);
    if (result.ok && result.data.content) Object.assign(merged, result.data.content);
  }));
  return merged;
}
