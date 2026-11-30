import { useEffect } from 'react';
import { API_BASE } from '../config/api';

/**
 * Per-page SEO for the single-page app: title, description, canonical, Open Graph,
 * Twitter card, robots and JSON-LD, kept in sync as the visitor navigates.
 *
 * Google renders JavaScript, so this covers search. Link-preview bots (WhatsApp, Facebook)
 * don't run JavaScript; product shares therefore use the API's /seo/share/product/:handle
 * page, which carries the same tags server-side (see productShareUrl).
 */

export const SITE_NAME = 'DSS Dubai Sundar';
const DEFAULT_TITLE = 'DSS Dubai Sundar | Textiles for the Whole Family, Rasipuram';
const DEFAULT_DESCRIPTION =
  'DSS Dubai Sundar, Rasipuram: sarees, kurtis, shirts, veshtis and kidswear for the whole family. Cash on delivery across India.';
const DEFAULT_IMAGE = '/dss-logo-512.jpg';

/** Public site origin: VITE_SITE_URL in production, else wherever the page is served from. */
export function siteOrigin() {
  const env = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
  if (env) return env;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

export function absoluteUrl(pathOrUrl) {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${siteOrigin()}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

/** Link to share on WhatsApp etc.: a server-rendered preview page that forwards to the product. */
export function productShareUrl(handle) {
  return `${API_BASE}/seo/share/product/${encodeURIComponent(handle)}`;
}

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!content) {
    if (el && el.dataset.seo === '1') el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    el.dataset.seo = '1';
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

/**
 * @param {{ title?: string, description?: string, image?: string, path?: string,
 *           type?: 'website'|'product'|'article', jsonLd?: object|object[]|null, noindex?: boolean }} opts
 */
export function useSeo({ title, description, image, path, type = 'website', jsonLd = null, noindex = false } = {}) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
    const desc = clip(description || DEFAULT_DESCRIPTION, 160);
    const url = absoluteUrl(path || (typeof window !== 'undefined' ? window.location.pathname : '/'));
    const img = absoluteUrl(image || DEFAULT_IMAGE);

    document.title = fullTitle;
    setMeta('name', 'description', desc);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setCanonical(url);
    setMeta('property', 'og:site_name', SITE_NAME);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:type', type === 'product' ? 'product' : type);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', img);
    setMeta('property', 'og:locale', 'en_IN');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', desc);
    setMeta('name', 'twitter:image', img);

    let script = null;
    if (ld) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.seo = '1';
      script.textContent = ld;
      document.head.appendChild(script);
    }
    return () => {
      if (script) script.remove();
    };
  }, [title, description, image, path, type, ld, noindex]);
}

/** schema.org Organization / ClothingStore for the home page. */
export function storeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'ClothingStore',
    name: SITE_NAME,
    url: siteOrigin() || undefined,
    logo: absoluteUrl('/dss-logo-512.jpg'),
    image: absoluteUrl('/dss-logo-512.jpg'),
    description: DEFAULT_DESCRIPTION,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Rasipuram',
      addressRegion: 'Tamil Nadu',
      addressCountry: 'IN',
    },
    areaServed: 'IN',
    currenciesAccepted: 'INR',
  };
}

/** schema.org Product for a product page. */
export function productJsonLd(product) {
  if (!product) return null;
  const images = (Array.isArray(product.images) && product.images.length ? product.images : [product.featuredImage]).filter(Boolean);
  const inStock = product.inStock !== false && Number(product.stockQuantity ?? 1) > 0;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: clip(product.description, 500) || undefined,
    image: images.map(absoluteUrl),
    sku: product.sku || undefined,
    brand: { '@type': 'Brand', name: 'DSS' },
    category: product.category || undefined,
    material: product.fabric || undefined,
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(`/product/${encodeURIComponent(product.handle)}`),
      priceCurrency: 'INR',
      price: Number(product.price || 0).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: SITE_NAME },
    },
  };
  const rating = Number(product.rating);
  const count = Number(product.reviewCount);
  if (rating > 0 && count > 0) {
    ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: rating, reviewCount: count };
  }
  return ld;
}

/** schema.org BreadcrumbList. items: [{ name, path }] */
export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}
