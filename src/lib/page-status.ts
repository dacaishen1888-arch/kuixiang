import { canonicalRoute, readRoute, routePath } from '../components/nav-data.ts';

const INFO = new Set(['about', 'contact', 'faq', 'guide', 'sitemap', 'terms', 'privacy', 'method']);

export type PageDecision =
  | { action: 'next' }
  | { action: 'spa' }
  | { action: 'redirect'; to: string; status: 302 };

function barePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '');
  return pathname;
}

/** How Pages should answer a path when `_redirects` is not deployed. */
export function classifyPath(pathname: string, method = 'GET'): PageDecision {
  if (method !== 'GET' && method !== 'HEAD') return { action: 'next' };
  if (pathname.startsWith('/api/') || pathname.startsWith('/assets/')) return { action: 'next' };
  const leaf = pathname.split('/').pop() ?? '';
  if (leaf.includes('.')) return { action: 'next' };

  const bare = barePath(pathname);
  if (bare === '/' || bare === '/404') return { action: 'next' };
  const id = bare.slice(1);
  if (INFO.has(id)) return { action: 'next' };

  const route = readRoute(bare);
  if (route === 'unknown') return { action: 'next' };
  const target = routePath(canonicalRoute(route));
  if (target !== bare) return { action: 'redirect', to: target, status: 302 };
  return { action: 'spa' };
}
