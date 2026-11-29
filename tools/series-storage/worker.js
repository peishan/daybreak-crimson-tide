// Cloudflare Worker that serves the series videos and captions from a private R2 bucket, but only to someone who supplies the access key.
// The player already sends the key as ?key=... on every clip request (series/config.json storage.auth), so no player change is needed.
//
// Bindings (see wrangler.toml):  MEDIA = the R2 bucket,  KEYHASH = SHA-256 (hex) of the access key = access.keyHash in series/config.json
// Optional variable:             ALLOW_ORIGIN = your site, e.g. https://peishan.github.io (default: any origin)
//
// Files are looked up by the same layout the repo uses: ep001/001.mp4, ep001/001.vtt, ...
// Range requests are supported, so seeking and preloading work exactly as they do from the repo.

async function sha256hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*',
      'Access-Control-Allow-Headers': 'Range',
      'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
      'Vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: cors });

    const url = new URL(request.url);
    const key = url.searchParams.get('key') || '';
    if (!env.KEYHASH || (await sha256hex(key)) !== String(env.KEYHASH).toLowerCase()) return new Response('Forbidden', { status: 403, headers: cors });

    const name = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!/^ep\d{3}\/\d{3}\.(mp4|vtt)$/.test(name)) return new Response('Not found', { status: 404, headers: cors });

    const object = await env.MEDIA.get(name, { range: request.headers, onlyIf: request.headers });
    if (!object) return new Response('Not found', { status: 404, headers: cors });

    const headers = new Headers(cors);
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', 'private, max-age=86400');
    if (name.endsWith('.vtt')) headers.set('Content-Type', 'text/vtt; charset=utf-8');
    if (object.range) {
      const offset = object.range.offset || 0, length = object.range.length != null ? object.range.length : object.size - offset;
      headers.set('Content-Range', 'bytes ' + offset + '-' + (offset + length - 1) + '/' + object.size);
      headers.set('Content-Length', String(length));
    }
    const status = object.body ? (request.headers.get('range') ? 206 : 200) : 304;
    return new Response(request.method === 'HEAD' ? null : object.body, { headers, status });
  }
};
