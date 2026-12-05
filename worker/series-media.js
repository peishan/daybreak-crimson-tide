// Cloudflare Worker: serves series clips from the private R2 bucket, only to requests that carry the series key.
// Setup (Cloudflare dashboard > Workers & Pages): create a Worker, paste this file, then under Settings:
//   Bindings   > Add > R2 bucket       : variable name MEDIA, bucket dct-series
//   Variables  > Add                   : KEY_HASH = the SHA-256 of the series key (the same keyHash as in series/config.json)
// The player asks for  https://<worker>/ep001/001.mp4?key=<series key>&v=<version>
export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Range',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, ETag',
      'Access-Control-Max-Age': '86400',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: cors });

    const url = new URL(request.url);
    const key = url.searchParams.get('key') || '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (!key || hex !== String(env.KEY_HASH || '').toLowerCase()) return new Response('Unauthorized', { status: 401, headers: cors });

    let name = '';
    try { name = decodeURIComponent(url.pathname.slice(1)); } catch (e) { /* bad encoding */ }
    if (!/^ep\d{3}\/\d{2,3}\.(mp4|vtt)$/.test(name)) return new Response('Not found', { status: 404, headers: cors });

    const wantsRange = request.headers.has('Range');
    const obj = request.method === 'HEAD' ? await env.MEDIA.head(name) : await env.MEDIA.get(name, { range: request.headers });
    if (!obj) return new Response('Not found', { status: 404, headers: cors });

    const h = new Headers(cors);
    obj.writeHttpMetadata(h);
    if (!h.get('Content-Type')) h.set('Content-Type', name.endsWith('.vtt') ? 'text/vtt' : 'video/mp4');
    h.set('ETag', obj.httpEtag);
    h.set('Accept-Ranges', 'bytes');
    h.set('Cache-Control', 'private, max-age=86400');

    let status = 200;
    if (wantsRange && obj.range) {
      const r = obj.range;
      const start = r.suffix !== undefined ? obj.size - r.suffix : (r.offset || 0);
      const len = r.suffix !== undefined ? r.suffix : (r.length !== undefined ? r.length : obj.size - start);
      h.set('Content-Range', 'bytes ' + start + '-' + (start + len - 1) + '/' + obj.size);
      h.set('Content-Length', String(len));
      status = 206;
    } else {
      h.set('Content-Length', String(obj.size));
    }
    return new Response(request.method === 'HEAD' ? null : obj.body, { status, headers: h });
  },
};
