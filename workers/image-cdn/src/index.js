/**
 * DSS Textiles - Cloudflare Worker Image CDN & Edge Caching Proxy
 * 
 * Proxies and aggressively caches Supabase public storage objects at Cloudflare's
 * global edge (300+ PoPs). Protects Supabase egress quota while delivering sub-20ms
 * image loads worldwide.
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Root Healthcheck & Info
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          status: 'ok',
          service: 'DSS Textiles Image CDN Worker',
          supabaseHost: env.SUPABASE_STORAGE_HOST || 'mnqdijbxlfmbgysfouek.supabase.co',
          timestamp: new Date().toISOString()
        }),
        {
          headers: {
            'content-type': 'application/json',
            'access-control-allow-origin': '*'
          }
        }
      );
    }

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET, HEAD, OPTIONS',
          'access-control-allow-headers': '*',
          'access-control-max-age': '86400'
        }
      });
    }

    // Only allow GET and HEAD requests for images
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    // 1. Build Origin URL pointing to Supabase Public Storage
    const storageHost = env.SUPABASE_STORAGE_HOST || 'mnqdijbxlfmbgysfouek.supabase.co';
    let path = url.pathname;

    // Normalize path:
    // Support direct format: /products/img.png -> /storage/v1/object/public/products/img.png
    // Or full path: /storage/v1/object/public/...
    if (!path.startsWith('/storage/v1/object/public/')) {
      // Strip leading slash
      const cleanPath = path.replace(/^\/+/, '');
      path = `/storage/v1/object/public/${cleanPath}`;
    }

    const originUrl = `https://${storageHost}${path}`;

    // 2. Cache Key includes path & transform params (e.g. width, quality, format)
    const cache = caches.default;
    const cacheKey = new Request(url.toString(), request);

    // 3. Check Cloudflare Edge Cache
    let cachedResponse = await cache.match(cacheKey);
    if (cachedResponse) {
      // Cache HIT: return directly from Cloudflare Edge
      const newHeaders = new Headers(cachedResponse.headers);
      newHeaders.set('X-CDN-Cache', 'HIT');
      newHeaders.set('Access-Control-Allow-Origin', '*');
      return new Response(cachedResponse.body, {
        status: cachedResponse.status,
        statusText: cachedResponse.statusText,
        headers: newHeaders
      });
    }

    // 4. Cache MISS: Fetch from Supabase Storage
    const fetchOptions = {
      headers: {
        'User-Agent': 'DSS-Textiles-Image-CDN/1.0',
        'Accept': request.headers.get('Accept') || 'image/avif,image/webp,image/*,*/*'
      }
    };

    // If Cloudflare Image Resizing parameters are requested
    const width = url.searchParams.get('width');
    const height = url.searchParams.get('height');
    const quality = url.searchParams.get('quality');
    // Workers' cf.image does not accept 'auto'; webp works in every current browser and keeps
    // one cached copy per URL (the cache key does not vary on the Accept header).
    const requestedFormat = url.searchParams.get('format');
    const format = requestedFormat === 'avif' || requestedFormat === 'webp' ? requestedFormat : 'webp';

    // Resizing needs Image Transformations on a Cloudflare zone (your own domain); it is not
    // available on workers.dev, so it stays off until IMAGE_RESIZING = "true" in wrangler.toml.
    if (env.IMAGE_RESIZING === 'true' && (width || height || quality)) {
      fetchOptions.cf = {
        image: {
          width: width ? parseInt(width, 10) : undefined,
          height: height ? parseInt(height, 10) : undefined,
          quality: quality ? parseInt(quality, 10) : 85,
          format: format,
          fit: 'scale-down'
        }
      };
    }

    try {
      const originResponse = await fetch(originUrl, fetchOptions);

      if (!originResponse.ok) {
        return new Response(`Asset Not Found: ${originResponse.status}`, {
          status: originResponse.status,
          headers: {
            'content-type': 'text/plain',
            'access-control-allow-origin': '*'
          }
        });
      }

      // 5. Construct Edge Cached Response with 1-Year Cache Headers
      const maxAge = env.DEFAULT_CACHE_MAX_AGE || '31536000';
      const headers = new Headers(originResponse.headers);

      headers.set('Cache-Control', `public, max-age=${maxAge}, s-maxage=${maxAge}, immutable, stale-while-revalidate=86400`);
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('X-CDN-Cache', 'MISS');
      headers.set('X-Origin-Host', storageHost);

      const responseToCache = new Response(originResponse.body, {
        status: originResponse.status,
        statusText: originResponse.statusText,
        headers
      });

      // Store in Cloudflare Edge Cache asynchronously
      // The Cache API only stores GET responses.
      if (request.method === 'GET') {
        ctx.waitUntil(cache.put(cacheKey, responseToCache.clone()));
      }

      return responseToCache;
    } catch (err) {
      return new Response(`Origin Fetch Error: ${err.message}`, {
        status: 502,
        headers: { 'content-type': 'text/plain' }
      });
    }
  }
};
