import { classifyPath } from '../src/lib/page-status.ts';

type AssetBinding = { fetch: (input: RequestInfo) => Promise<Response> };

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
  const decision = classifyPath(url.pathname, context.request.method);
  if (decision.action === 'next') return context.next();
  if (decision.action === 'redirect') {
    url.pathname = decision.to;
    return Response.redirect(url, decision.status);
  }
  const indexUrl = new URL('/index.html', url);
  const asset = await context.env.ASSETS.fetch(new Request(indexUrl, { method: 'GET' }));
  const headers = new Headers(asset.headers);
  headers.set('cache-control', 'no-cache');
  return new Response(context.request.method === 'HEAD' ? null : asset.body, { status: 200, headers });
};
