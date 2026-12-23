import { classifyPath } from '../src/lib/page-status.ts';
import { seoFor } from '../src/lib/seo.ts';
import { readRoute } from '../src/components/nav-data.ts';

type AssetBinding = { fetch: (input: RequestInfo) => Promise<Response> };

const CANONICAL_HOST = 'kuixiang.cn';

function canonicalRedirect(url: URL): Response | null {
  if (url.hostname === `www.${CANONICAL_HOST}`) {
    url.hostname = CANONICAL_HOST;
    url.protocol = 'https:';
    return Response.redirect(url, 301);
  }
  return null;
}

function withRouteSeo(html: string, pathname: string): string {
  const route = readRoute(pathname);
  const seo = seoFor(route);
  return html
    .replace(/<title>.*?<\/title>/, `<title>${seo.title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${seo.description}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${seo.title}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${seo.description}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${seo.url}"`)
    .replace(/<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="https://kuixiang.cn/og.png"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${seo.url}"`);
}

/**
 * Cloudflare Pages has no `_redirects` in this deploy. Known app routes must
 * still answer 200 with the SPA shell. Prerendered info pages and real 404s
 * are left to the asset server. Old aliases redirect to the canonical path.
 */
export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
  env: { ASSETS: AssetBinding };
}): Promise<Response> => {
  const url = new URL(context.request.url);
  const www = canonicalRedirect(url);
  if (www) return www;
  const decision = classifyPath(url.pathname, context.request.method);
  if (decision.action === 'next') return context.next();
  if (decision.action === 'redirect') {
    url.pathname = decision.to;
    return Response.redirect(url, decision.status);
  }
  const pretty = url.pathname.replace(/\/+$/, '') || '/';
  const prerendered = pretty === '/' ? '/index.html' : `${pretty}/index.html`;
  let asset = await context.env.ASSETS.fetch(new Request(new URL(prerendered, url), { method: 'GET' }));
  if (!asset.ok) {
    asset = await context.env.ASSETS.fetch(new Request(new URL('/index.html', url), { method: 'GET' }));
  }
  const headers = new Headers(asset.headers);
  headers.set('cache-control', 'no-cache');
  if (context.request.method === 'HEAD') return new Response(null, { status: 200, headers });
  const html = withRouteSeo(await asset.text(), pretty);
  headers.set('content-type', 'text/html; charset=utf-8');
  return new Response(html, { status: 200, headers });
};
