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
  const supabaseMatch = url.match(/\/storage\/v1\/object\/public\/(.+)$/);
  const path = supabaseMatch ? `/${supabaseMatch[1]}` : `/${url.replace(/^https?:\/\//, '')}`;

  const params = new URLSearchParams();
  if (options.width) params.set('width', options.width);
  if (options.quality) params.set('quality', options.quality);
  if (options.format) params.set('format', options.format);

  const query = params.toString() ? `?${params.toString()}` : '';
  return `${IMAGE_CDN_URL.replace(/\/$/, '')}${path}${query}`;
}
