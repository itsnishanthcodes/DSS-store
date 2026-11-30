import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CloudflareImageOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'webp' | 'avif' | 'auto';
  fit?: 'scale-down' | 'contain' | 'cover' | 'crop';
}

@Injectable()
export class CloudflareService {
  private readonly cdnDomain: string;

  constructor(private readonly configService: ConfigService) {
    this.cdnDomain =
      (this.configService.get<string>('CLOUDFLARE_IMAGE_CDN_DOMAIN') || '').replace(/\/$/, '');
  }

  /**
   * Route a Supabase Storage image through the image CDN worker (workers/image-cdn).
   * Same URL shape the storefront builds in frontend/src/config/api.js:
   *   https://<ref>.supabase.co/storage/v1/object/public/products/a.webp
   *   -> ${CLOUDFLARE_IMAGE_CDN_DOMAIN}/products/a.webp?width=600&quality=80&format=webp
   * The worker proxies Supabase, caches at the edge and resizes when Image Transformations
   * is enabled on the zone. Non-Supabase URLs are returned unchanged (the worker only proxies Supabase).
   */
  optimizeUrl(
    imageUrl: string,
    options: CloudflareImageOptions = { width: 800, quality: 85, format: 'webp' },
  ): string {
    if (!imageUrl) return '';

    // No CDN configured (CLOUDFLARE_IMAGE_CDN_DOMAIN unset): serve the original URL.
    if (!this.cdnDomain) return imageUrl;

    // Already routed through the CDN.
    if (imageUrl.startsWith(this.cdnDomain)) return imageUrl;

    const match = imageUrl.match(/^https?:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/([^?#]+)/);
    if (!match) return imageUrl;

    const params = new URLSearchParams();
    if (options.width) params.set('width', String(options.width));
    if (options.height) params.set('height', String(options.height));
    if (options.quality) params.set('quality', String(options.quality));
    if (options.format) params.set('format', options.format);

    const query = params.toString();
    return `${this.cdnDomain}/${match[1]}${query ? `?${query}` : ''}`;
  }
}
