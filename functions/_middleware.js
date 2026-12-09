export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    return context.next();
  }
  if (url.hostname === 'kuixiang.pages.dev') {
    return Response.redirect(new URL(url.pathname + url.search, 'https://kuixiang.cn'), 301);
  }
  const response = await context.next();
  if ((response.status === 301 || response.status === 302 || response.status === 308) && context.request.method === 'GET') {
    const location = response.headers.get('Location');
    if (location) {
      const target = new URL(location, url);
      const here = url.pathname.replace(/\/+$/, '') || '/';
      const there = target.pathname.replace(/\/+$/, '') || '/';
      if (target.origin === url.origin && here === there) {
        const index = await context.env.ASSETS.fetch(new URL('/index.html', url.origin));
        const headers = new Headers(index.headers);
        headers.set('Cache-Control', 'no-cache');
        return new Response(index.body, { status: 200, headers });
      }
    }
  }
  return response;
}
