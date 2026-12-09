export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'kuixiang.pages.dev') {
    return Response.redirect(new URL(url.pathname + url.search, 'https://kuixiang.cn'), 301);
  }
  const response = await context.next();
  const leaf = url.pathname.split('/').pop() ?? '';
  if (response.status === 404 && context.request.method === 'GET' && !leaf.includes('.')) {
    const index = await context.env.ASSETS.fetch(new URL('/index.html', url.origin));
    return new Response(index.body, { status: 200, headers: index.headers });
  }
  return response;
}
