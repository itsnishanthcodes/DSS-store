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
      this.configService.get<string>('CLOUDFLARE_IMAGE_CDN_DOMAIN') ||
      'https://cdn.dsstextiles.in';
  }

  // Transform an image URL into a Cloudflare Resized CDN URL
  optimizeUrl(
    imageUrl: string,
    options: CloudflareImageOptions = { width: 800, quality: 85, format: 'webp' },
  ): string {
    if (!imageUrl) return '';

    // If already a CDN URL or local image
    if (imageUrl.includes('/cdn-cgi/image/')) return imageUrl;

    const params: string[] = [];
    if (options.width) params.push(`width=${options.width}`);
    if (options.height) params.push(`height=${options.height}`);
    if (options.quality) params.push(`quality=${options.quality}`);
    if (options.format) params.push(`format=${options.format}`);
    if (options.fit) params.push(`fit=${options.fit}`);

    const paramString = params.length > 0 ? params.join(',') : 'format=webp,quality=85';
    return `${this.cdnDomain}/cdn-cgi/image/${paramString}/${imageUrl.replace(/^https?:\/\//, '')}`;
  }
}
