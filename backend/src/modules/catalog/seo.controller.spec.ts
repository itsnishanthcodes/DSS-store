import { NotFoundException } from '@nestjs/common';
import { SeoController, escapeHtml } from './seo.controller';

const product = {
  id: 'p1',
  handle: 'silk-saree',
  title: 'Silk "Saree" <b>',
  description: 'Soft & light',
  price: 4999,
  fabric: 'Pure silk',
  images: ['https://example.supabase.co/storage/v1/object/public/products/a.webp'],
  updatedAt: '2026-11-29T10:00:00.000Z',
};

function make(found = true) {
  const catalog: any = {
    getProductByHandle: jest.fn().mockResolvedValue(found ? product : null),
    getCategories: jest.fn().mockResolvedValue([
      { slug: 'sarees', isActive: true },
      { slug: 'hidden', isActive: false },
    ]),
    getProducts: jest.fn().mockResolvedValue({ data: [product], pagination: { totalPages: 1 } }),
  };
  const config: any = { get: (k: string) => (k === 'SITE_URL' ? 'https://shop.example/' : undefined) };
  return new SeoController(catalog, config);
}

describe('SeoController', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('builds a share page with escaped Open Graph tags and a redirect', async () => {
    const html = await make().shareProduct('silk-saree');
    expect(html).toContain('<meta property="og:title" content="Silk &quot;Saree&quot; &lt;b&gt; | DSS Dubai Sundar">');
    expect(html).toContain('<meta property="og:image" content="https://example.supabase.co/storage/v1/object/public/products/a.webp">');
    expect(html).toContain('content="0; url=https://shop.example/product/silk-saree"');
    expect(html).not.toContain('<b>');
  });

  it('returns 404 for unknown products', async () => {
    await expect(make(false).shareProduct('nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lists static pages, active categories and products in the sitemap', async () => {
    const xml = await make().sitemap();
    expect(xml).toContain('<loc>https://shop.example/</loc>');
    expect(xml).toContain('<loc>https://shop.example/collection/sarees</loc>');
    expect(xml).not.toContain('/collection/hidden');
    expect(xml).toContain('<loc>https://shop.example/product/silk-saree</loc><lastmod>2026-11-29</lastmod>');
  });
});
