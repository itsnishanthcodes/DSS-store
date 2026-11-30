// Central API and CDN configuration
export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const IMAGE_CDN_URL = import.meta.env.VITE_IMAGE_CDN_URL || '';

/**
 * Returns the CDN-optimized image URL if an Image CDN worker is configured,
 * otherwise falls back to the original Supabase or external URL.
 */
export function getOptimizedImageUrl(url, options = {}) {
  if (!url) return '';
  if (!IMAGE_CDN_URL) return url;
  
  // If already routed through CDN or relative
  if (url.startsWith(IMAGE_CDN_URL) || url.startsWith('/')) return url;

  // Extract bucket and path if it's a Supabase storage URL
  // e.g. https://<ref>.supabase.co/storage/v1/object/public/products/abc.jpg -> /products/abc.jpg
  // The CDN worker only proxies Supabase Storage, so any other host is served as-is.
  const supabaseMatch = url.match(/^https?:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/([^?#]+)/);
  if (!supabaseMatch) return url;
  const path = `/${supabaseMatch[1]}`;

  const params = new URLSearchParams();
  if (options.width) params.set('width', options.width);
  if (options.quality) params.set('quality', options.quality);
  if (options.format) params.set('format', options.format);

  const query = params.toString() ? `?${params.toString()}` : '';
  return `${IMAGE_CDN_URL.replace(/\/$/, '')}${path}${query}`;
}

/**
 * Small version of an uploaded photo for cards, carts and thumbnail strips.
 * Admin uploads store a 600px NAME-thumb.webp next to every NAME.webp in Supabase Storage.
 * Older photos have no thumbnail, so pair this with thumbFallback() as the img onError.
 */
export function thumbUrl(url) {
  if (!url || typeof url !== 'string') return url || '';
  if (!/\.supabase\.co\/storage\/v1\/object\/public\//.test(url)) return url;
  // Only admin uploads (dss_<time>_<id>.webp) have thumbnails; skip demo and older photos to avoid a 404 round trip.
  if (!/\/dss_\d+_[0-9a-f]+\.webp(\?|$)/i.test(url)) return url;
  return url.replace(/\.webp(\?|$)/i, '-thumb.webp');
}

/** img onError handler: if the -thumb image is missing, switch once to the full image. */
export function thumbFallback(fullUrl) {
  return (e) => {
    const img = e.currentTarget;
    if (!fullUrl || img.dataset.thumbFallback === '1') return;
    img.dataset.thumbFallback = '1';
    img.src = fullUrl;
  };
}
