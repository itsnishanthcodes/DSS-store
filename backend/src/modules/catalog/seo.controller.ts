import { Controller, Get, Header, NotFoundException, Param } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CatalogService } from './catalog.service';

const SITE_NAME = 'DSS Dubai Sundar';
const STATIC_PAGES = ['/', '/men', '/women', '/kids', '/collection/all', '/about-us', '/contact-us'];

/** Escapes text for HTML text nodes and attribute values. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const clip = (s: unknown, n: number) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

/**
 * Search-engine and link-preview support for the single-page storefront.
 *
 *   GET /api/v1/seo/sitemap.xml                 home, static pages, categories, published products
 *   GET /api/v1/seo/share/product/:handle       tiny HTML page with Open Graph / Twitter tags that
 *                                               forwards people to the storefront product page.
 *                                               WhatsApp/Facebook don't run JavaScript, so this is
 *                                               what makes shared product links show a rich preview.
 */
@Controller('seo')
export class SeoController {
  constructor(
    private readonly catalogService: CatalogService,
    private readonly configService: ConfigService,
  ) {}

  /** Public storefront origin: SITE_URL, then FRONTEND_URL, then the local dev server. */
  private siteUrl(): string {
    const raw =
      this.configService.get<string>('SITE_URL') ||
      this.configService.get<string>('FRONTEND_URL') ||
      'http://localhost:5173';
    return raw.trim().replace(/\/+$/, '');
  }

  private absolute(pathOrUrl: string): string {
    if (!pathOrUrl) return '';
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    return `${this.siteUrl()}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
  }

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=600')
  async sitemap(): Promise<string> {
    const site = this.siteUrl();
    const urls: { loc: string; lastmod?: string; priority: string }[] = STATIC_PAGES.map((p) => ({
      loc: `${site}${p}`,
      priority: p === '/' ? '1.0' : '0.6',
    }));

    const categories = await this.catalogService.getCategories();
    for (const c of categories) {
      if (c.isActive === false) continue;
      urls.push({ loc: `${site}/collection/${encodeURIComponent(c.slug)}`, priority: '0.7' });
    }

    // Page through published products (100 per page, the API maximum).
    for (let page = 1, pages = 1; page <= pages && page <= 100; page++) {
      const res: any = await this.catalogService.getProducts({ page, limit: 100 } as any);
      pages = Number(res?.pagination?.totalPages) || 1;
      for (const p of res?.data || []) {
        const lastmod = p.updatedAt ? new Date(p.updatedAt) : null;
        urls.push({
          loc: `${site}/product/${encodeURIComponent(p.handle)}`,
          lastmod: lastmod && !isNaN(lastmod.getTime()) ? lastmod.toISOString().slice(0, 10) : undefined,
          priority: '0.8',
        });
      }
    }

    const body = urls
      .map(
        (u) =>
          `  <url><loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`,
      )
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  }

  @Get('share/product/:handle')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=600')
  async shareProduct(@Param('handle') handle: string): Promise<string> {
    const product = await this.catalogService.getProductByHandle(handle);
    if (!product) throw new NotFoundException('Product not found');

    const url = `${this.siteUrl()}/product/${encodeURIComponent(product.handle)}`;
    const title = `${product.title} | ${SITE_NAME}`;
    const price = `₹${Number(product.price || 0).toLocaleString('en-IN')}`;
    const description = clip(`${price}${product.fabric ? ` · ${product.fabric}` : ''}. ${product.description || ''}`, 200);
    const image = this.absolute(product.images?.[0] || product.featuredImage || '/dss-logo-512.jpg');
    const e = escapeHtml;

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${e(url)}">
<meta property="og:site_name" content="${e(SITE_NAME)}">
<meta property="og:type" content="product">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(image)}">
<meta property="og:image:alt" content="${e(product.title)}">
<meta property="og:locale" content="en_IN">
<meta property="product:price:amount" content="${e(Number(product.price || 0).toFixed(2))}">
<meta property="product:price:currency" content="INR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(title)}">
<meta name="twitter:description" content="${e(description)}">
<meta name="twitter:image" content="${e(image)}">
<meta http-equiv="refresh" content="0; url=${e(url)}">
</head>
<body style="font-family:system-ui,sans-serif;padding:24px">
<p><a href="${e(url)}">${e(product.title)} at ${e(SITE_NAME)}</a></p>
<script>location.replace(${JSON.stringify(url).replace(/</g, '\\u003c')});</script>
</body>
</html>
`;
  }
}
