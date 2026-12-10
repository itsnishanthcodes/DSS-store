import React, { useRef } from 'react';
import { Heart } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { getOptimizedImageUrl, thumbUrl, thumbFallback } from '../config/api';
import { getDepartment, productDepartment, deptColor } from '../lib/departments';

const COLOR_HEX = {
  red: '#c8102e', ruby: '#b3123f', maroon: '#7a1f2b', wine: '#6d1030', pink: '#ff7aa8', blush: '#f3b6c2', peach: '#ffc2a1',
  orange: '#f08c00', mustard: '#e0a526', yellow: '#ffd166', gold: '#d4a637', cream: '#f6ecd6', ivory: '#fbf6ea', sand: '#d9c7a3',
  khaki: '#b29a6b', white: '#ffffff', black: '#151515', charcoal: '#333a44', grey: '#8a8a8a', navy: '#1d2a5b', blue: '#2f62d6',
  royal: '#1f4fa0', sky: '#8ec5ff', indigo: '#2b3a8f', teal: '#2a8c82', peacock: '#1f6f8b', mint: '#7fd8be', green: '#2f8f4e',
  bottle: '#2f6f5e', emerald: '#1f9a6e', olive: '#6b7a3a', sage: '#a3b18a', purple: '#6a3d9a', lilac: '#c8a2e8', coral: '#ef7d5a',
};
function colorHex(name = '') {
  const n = name.toLowerCase();
  const key = Object.keys(COLOR_HEX).find((k) => n.includes(k));
  return key ? COLOR_HEX[key] : '#cfc6bd';
}

export default function ProductCard({ product }) {
  const { navigate, addToCart, wishlist, toggleWishlist, collections } = useShop();
  const mediaRef = useRef(null);

  const isWishlisted = wishlist.includes(product.id);
  const opts = { width: 600, quality: 80 };
  const primary = getOptimizedImageUrl(product.images?.[0] || product.featuredImage, opts) || '/dss-logo-512.jpg';
  const secondary = getOptimizedImageUrl(product.images?.[1], opts) || null;

  const dept = productDepartment(product, collections);
  const deptInfo = getDepartment(dept);
  const price = Number(product.price || 0);
  const orig = Number(product.originalPrice ?? product.compare_at_price ?? product.original_price ?? 0);
  const off = orig > price ? Math.round(((orig - price) / orig) * 100) : 0;
  const sizes = (product.sizes || []).filter((s) => typeof s === 'string').slice(0, 6);
  const soldOut = product.inStock === false || (product.stockQuantity !== undefined && product.stockQuantity <= 0);
  const catName = collections.find((c) => c.slug === product.category)?.name;

  // Gentle 3D tilt that follows the pointer
  const onMove = (e) => {
    const el = mediaRef.current;
    if (!el || window.matchMedia?.('(hover: none)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
  };
  const onLeave = () => {
    if (mediaRef.current) mediaRef.current.style.transform = '';
  };

  const quickAdd = (e, size) => {
    const media = mediaRef.current;
    const alt = media?.querySelector('img.is-alt');
    // Fly whichever photo the shopper is looking at (hover swaps to the second one).
    const from = alt && Number(getComputedStyle(alt).opacity) > 0.5 ? alt : media?.querySelector('img.is-main');
    addToCart(product, size, 1, null, { from, anchor: e.currentTarget });
  };

  return (
    <article
      className="ds-card"
      style={{ '--c': deptColor(dept) }}
      onClick={() => navigate('product', product.handle)}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <div className="ds-card__media" ref={mediaRef}>
        <img className="is-main" src={thumbUrl(primary)} onError={thumbFallback(primary)} alt={product.title} loading="lazy" decoding="async" width="600" height="750" />
        {secondary && <img className="is-alt" src={thumbUrl(secondary)} onError={thumbFallback(secondary)} alt="" loading="lazy" decoding="async" width="600" height="750" />}
        {deptInfo && <span className="ds-card__tag">{deptInfo.name}</span>}
        {off > 0 && !soldOut && <span className="ds-card__off">{off}% off</span>}
        {soldOut && <span className="ds-card__off">Sold out</span>}
        <button
          type="button"
          className={`ds-card__heart ${isWishlisted ? 'is-on' : ''}`}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isWishlisted}
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
        >
          <Heart size={18} />
        </button>
        {!soldOut && sizes.length > 0 && (
          <div className="ds-card__quick" onClick={(e) => e.stopPropagation()}>
            <small>Quick add: pick a size</small>
            {sizes.map((s) => (
              <button type="button" key={s} onClick={(e) => quickAdd(e, s)}>
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ds-card__body">
        {catName && <span className="ds-card__meta">{catName}</span>}
        <h3 className="ds-card__title">{product.title}</h3>
        <div className="ds-price">
          <span>₹{price.toLocaleString('en-IN')}</span>
          {off > 0 && <s>₹{orig.toLocaleString('en-IN')}</s>}
          {off > 0 && <em>Save {off}%</em>}
        </div>
        {product.colors?.length > 0 && (
          <div className="ds-dots" aria-label={`${product.colors.length} colours`}>
            {product.colors.slice(0, 5).map((c) => (
              <i key={c} title={c} style={{ background: colorHex(c) }} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
