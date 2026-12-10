import React, { useState, useEffect, useRef } from 'react';
import { TempleBorder, KolamMark } from '../components/Heritage';
import { weaveFor } from '../lib/heritage';
import { 
  Heart, 
  Star, 
  ShoppingBag, 
  RefreshCw, 
  ShieldCheck, 
  Ruler, 
  ChevronDown, 
  ChevronUp, 
  CheckCircle2, 
  Tag,
  Share2,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { useSeo, productJsonLd, productShareUrl } from '../lib/seo';
import { API_BASE, thumbUrl, thumbFallback } from '../config/api';
import SizeChartModal from '../components/SizeChartModal';
import { productDepartment } from '../lib/departments';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage({ productHandle }) {
  const { 
    products, 
    addToCart, 
    wishlist, 
    toggleWishlist, 
    setIsCheckoutOpen,
    navigate,
    collections
  } = useShop();

  const product = products.find((p) => p.handle === productHandle || p.id === productHandle) || products[0];

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState(product?.colors?.[0] || null);
  const [selectedSize, setSelectedSize] = useState(product?.sizes?.[0] || 'M');
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState('desc');

  // Phones: once the main "Add to Bag" button scrolls away, keep a slim buy
  // bar above the bottom navigation so shoppers never have to scroll back.
  const ctaRef = useRef(null);
  const swipeX = useRef(0);
  const mainImageRef = useRef(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = ctaRef.current;
      setShowBuyBar(!!el && el.getBoundingClientRect().bottom < 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [product?.id]);

  // Multi-color & Variant derivation
  const activeColor = selectedColor || product?.colors?.[0] || null;
  const variantsForColor = (product?.variants && activeColor)
    ? product.variants.filter((v) => !v.color || v.color.toLowerCase() === activeColor.toLowerCase() || v.color === 'Standard')
    : [];

  const availableSizesForColor = variantsForColor.length > 0
    ? Array.from(new Set(variantsForColor.map((v) => v.size)))
    : (product?.sizes || ['S', 'M', 'L', 'XL', '2XL']);

  const activeVariant = (product?.variants && activeColor)
    ? product.variants.find((v) => (!v.color || v.color.toLowerCase() === activeColor.toLowerCase() || v.color === 'Standard') && v.size === selectedSize)
    : null;

  const currentStock = activeVariant
    ? Number(activeVariant.stockQuantity)
    : (product?.stockQuantity !== undefined ? Number(product.stockQuantity) : 50);

  const isCurrentSelectionOutOfStock = product?.inStock === false || currentStock <= 0;

  // Auto-switch to available size if current selectedSize not in new color
  useEffect(() => {
    if (availableSizesForColor.length > 0 && !availableSizesForColor.includes(selectedSize)) {
      setSelectedSize(availableSizesForColor[0]);
    }
  }, [selectedColor, product]);

  // Customer reviews state & real API integration
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');
  const [reviewsData, setReviewsData] = useState({
    averageRating: 5.0,
    totalReviews: 0,
    ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    reviews: []
  });
  const [newReview, setNewReview] = useState({
    name: '',
    rating: 5,
    title: '',
    comment: '',
    orderNumber: ''
  });

  const fetchReviews = async (productId) => {
    if (!productId) return;
    try {
      const res = await fetch(`${API_BASE}/customer/reviews/product/${productId}`);
      if (res.ok) {
        const data = await res.json();
        setReviewsData(data);
      }
    } catch (err) {
      console.warn('Failed to fetch reviews:', err);
    }
  };

  useEffect(() => {
    if (product?.id) {
      fetchReviews(product.id);
    }
  }, [product?.id]);

  const [addedSuccess, setAddedSuccess] = useState(false);

  // SEO: only describe the product when the URL really matches it (the page falls back to
  // the first product for unknown handles; that fallback must not be indexed).
  const seoProduct = products.find((p) => p.handle === productHandle || p.id === productHandle) || null;
  useSeo({
    title: seoProduct?.title,
    description: seoProduct
      ? `${seoProduct.title}${seoProduct.fabric ? `, ${seoProduct.fabric}` : ''}. ₹${Number(seoProduct.price || 0).toLocaleString('en-IN')} at DSS Dubai Sundar, Rasipuram. ${seoProduct.description || ''}`
      : undefined,
    image: seoProduct?.images?.[0] || seoProduct?.featuredImage,
    path: seoProduct ? `/product/${encodeURIComponent(seoProduct.handle)}` : undefined,
    type: seoProduct ? 'product' : 'website',
    jsonLd: seoProduct ? productJsonLd(seoProduct) : null,
    noindex: !seoProduct && products.length > 0,
  });

  if (!product) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center bg-white text-neutral-800 space-y-4">
        <div className="w-10 h-10 border-3 border-neutral-300 border-t-black rounded-full animate-spin" />
        <p className="text-xs font-bold uppercase tracking-widest text-neutral-500 font-display">
          Loading Garment Details...
        </p>
      </div>
    );
  }

  const images = product.images && product.images.length > 0 ? product.images : [
    'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80'
  ];

  const isWishlisted = wishlist.includes(product.id);

  // Compute pricing safely to prevent NaN bugs
  const price = Number(product?.price) || 0;
  const originalPrice = Number(product?.originalPrice ?? product?.compare_at_price ?? product?.original_price ?? 0);
  const hasDiscount = originalPrice > price && originalPrice > 0;
  const savings = hasDiscount ? originalPrice - price : 0;
  
  let calculatedDiscount = 0;
  if (hasDiscount && originalPrice > 0) {
    calculatedDiscount = Math.round(((originalPrice - price) / originalPrice) * 100);
  } else if (product?.discountPercentage || product?.discount_percentage) {
    const raw = Number(product.discountPercentage ?? product.discount_percentage);
    if (!isNaN(raw) && raw > 0) calculatedDiscount = Math.round(raw);
  }
  const discountPercent = !isNaN(calculatedDiscount) && calculatedDiscount > 0 && calculatedDiscount < 100 ? calculatedDiscount : null;

  // Check if any garment specifications actually exist for this product
  const hasGarmentSpecs = Boolean(
    (product?.fabric && product.fabric.trim()) ||
    (product?.careInstructions && product.careInstructions.trim()) ||
    product?.gsm ||
    (product?.fabricCare && Object.values(product.fabricCare).some(Boolean)) ||
    (product?.specifications && Object.keys(product.specifications).length > 0)
  );

  const handleAddToCart = (e) => {
    addToCart(product, selectedSize, 1, selectedColor, { from: mainImageRef.current, anchor: e.currentTarget });
    setAddedSuccess(true);
    setTimeout(() => setAddedSuccess(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart(product, selectedSize, 1, selectedColor, false); // goes straight to checkout
    navigate('checkout');
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!newReview.name?.trim() || !newReview.comment?.trim() || !product?.id) return;

    setSubmittingReview(true);
    setReviewSuccessMsg('');
    try {
      const res = await fetch(`${API_BASE}/customer/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          customerName: newReview.name.trim(),
          rating: Number(newReview.rating) || 5,
          title: newReview.title?.trim() || undefined,
          comment: newReview.comment.trim(),
          orderNumber: newReview.orderNumber?.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to submit review.');
      }

      const resData = await res.json();
      setReviewSuccessMsg(resData.message || 'Thank you! Your review has been published.');
      setNewReview({ name: '', rating: 5, title: '', comment: '', orderNumber: '' });
      setTimeout(() => {
        setReviewSuccessMsg('');
        setShowReviewModal(false);
      }, 1500);

      // Re-fetch reviews to update live counts
      fetchReviews(product.id);
    } catch (err) {
      alert(err.message || 'Could not submit review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  // "Complete the family look": two from the same department, then one each from the others
  const thisDept = productDepartment(product, collections);
  const relatedProducts = (() => {
    const others = products.filter((p) => p.id !== product.id);
    const same = others.filter((p) => productDepartment(p, collections) === thisDept).slice(0, 2);
    const rest = ['men', 'women', 'kids']
      .filter((d) => d !== thisDept)
      .map((d) => others.find((p) => productDepartment(p, collections) === d))
      .filter(Boolean);
    const pick = [...same, ...rest];
    return (pick.length >= 4 ? pick : [...pick, ...others.filter((p) => !pick.includes(p))]).slice(0, 4);
  })();

  const weave = weaveFor(product);

  return (
    <div className="w-full bg-white text-neutral-900 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-neutral-400 font-bold">
        <button onClick={() => navigate('home')} className="hover:text-black transition-colors">Home</button>
        <span>/</span>
        <button onClick={() => navigate('collection', 'all')} className="hover:text-black transition-colors">Catalog</button>
        <span>/</span>
        <span className="text-red-600 truncate max-w-xs">{product.title}</span>
      </div>

      {/* Main PDP Grid: Gallery (Left) & Buy Box (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
        {/* Left Column: media gallery. Thumbnails sit in their own column (a
            row on phones); the main card is a 3:4 frame with the photo contained
            so the whole garment shows. Swiping the main card on touch screens
            steps through the images. */}
        <div className="lg:col-span-7 ds-pdp-gal">
          <div className="ds-pdp-gal__thumbs" role="tablist" aria-label="Product images">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={activeImageIndex === idx}
                aria-label={`Image ${idx + 1}`}
                onClick={() => setActiveImageIndex(idx)}
                className={`ds-pdp-gal__thumb ${activeImageIndex === idx ? 'is-on' : ''}`}
              >
                <img src={thumbUrl(img)} onError={thumbFallback(img)} alt="" loading="lazy" decoding="async" width="72" height="96" />
              </button>
            ))}
          </div>

          <div className="ds-pdp-gal__stage">
            <div
              className="ds-pdp-arch ds-pdp-gal__main group"
              onTouchStart={(e) => { swipeX.current = e.touches[0].clientX; }}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - swipeX.current;
                if (images.length > 1 && Math.abs(dx) > 40) {
                  setActiveImageIndex((i) => (i + (dx < 0 ? 1 : -1) + images.length) % images.length);
                }
              }}
            >
              <img
                ref={mainImageRef}
                src={images[activeImageIndex]}
                alt={product.title}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                width="1200"
                height="1500"
                className="transition-transform duration-700 ease-out group-hover:scale-105"
              />
              {images.length > 1 && (
                <span className="ds-pdp-gal__count" aria-hidden="true">{activeImageIndex + 1} / {images.length}</span>
              )}
            </div>

            {(discountPercent || (product?.fabric && product.fabric.trim())) && (
              <div className="ds-pdp-gal__tags">
                {discountPercent && (
                  <span className="shimmer-effect ds-pdp-gal__tag is-sale">{discountPercent}% OFF</span>
                )}
                {product?.fabric && product.fabric.trim() && (
                  <span className="ds-pdp-gal__tag is-fabric" title={product.fabric}>{product.fabric}</span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className="ds-pdp-gal__wish"
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart className={`w-5 h-5 transition-colors ${isWishlisted ? 'fill-red-600 text-red-600' : 'text-neutral-700'}`} />
            </button>
          </div>
        </div>

        {/* Right Column: Buy Box & Product Meta */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-28">
          <div>
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-neutral-400 mb-1.5 font-display">
              <span className="text-neutral-500 font-black">DSS DUBAI SUNDAR</span>
              <span className="text-neutral-400 font-mono">SKU: {product.variants?.[0]?.sku || product.sku || 'DSS'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 leading-tight tracking-tight font-display">
              {product.title}
            </h1>

            {/* Rating Stars with Pill Badge */}
            <div className="flex items-center gap-2 mt-2.5">
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-600 text-xs font-black">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{reviewsData.totalReviews > 0 ? reviewsData.averageRating : (product.rating || '5.0')}</span>
              </div>
              <span className="text-xs text-neutral-400 font-semibold">
                {reviewsData.totalReviews > 0
                  ? `(${reviewsData.totalReviews} verified ${reviewsData.totalReviews === 1 ? 'review' : 'reviews'})`
                  : 'Be the first to review'}
              </span>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${product.title} – ₹${Number(product.price || 0).toLocaleString('en-IN')} at DSS Dubai Sundar\n${productShareUrl(product.handle)}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-neutral-200 text-xs font-black text-neutral-700 hover:border-emerald-500 hover:text-emerald-700 transition-colors"
                aria-label={`Share ${product.title} on WhatsApp`}
              >
                <Share2 className="w-3.5 h-3.5" />
                Share on WhatsApp
              </a>
            </div>
          </div>

          {/* Pricing Box with Curvy Border */}
          <div className="p-5 bg-neutral-50/80 rounded-3xl border border-neutral-200">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight">
                ₹{price}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-base text-neutral-400 line-through">
                    ₹{originalPrice}
                  </span>
                  <span className="text-xs font-black uppercase text-red-600 bg-red-100 px-2.5 py-0.5 rounded-full">
                    Save ₹{savings} ({discountPercent}% OFF)
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-neutral-500 mt-1.5 font-medium">
              Inclusive of all taxes • Free shipping on orders over ₹499
            </p>
          </div>

          {/* Special Offers Callout with Curvy Pills */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-xs p-3 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-amber-900">
              <Tag className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span><strong>Prepaid Offer:</strong> Flat 10% OFF on Razorpay UPI orders with code <strong>PREPAID10</strong></span>
            </div>
            <div className="flex items-center gap-2.5 text-xs p-3 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl text-emerald-900">
              <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span><strong>Combo Deal:</strong> Buy any 2 apparel & get extra ₹100 Off (Code: <strong>COMBO100</strong>)</span>
            </div>
          </div>

          {/* Color Selector if available */}
          {product.colors && product.colors.length > 0 && (
            <div className="space-y-2 pt-1">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                Color: <strong className="text-black">{selectedColor || product.colors[0]}</strong>
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {product.colors.map((col) => (
                  <button
                    key={col}
                    onClick={() => setSelectedColor(col)}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-full border-2 transition-all duration-200 ${
                      (selectedColor || product.colors[0]) === col
                        ? 'border-black bg-black text-white shadow-xs'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                    }`}
                  >
                    {col}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector with Curvy Pills & Size Chart trigger */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-800">
                Select Size: <strong className="text-black">{selectedSize}</strong>
              </span>
              <button
                onClick={() => setIsSizeChartOpen(true)}
                className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Chart</span>
              </button>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {availableSizesForColor.map((size) => {
                const sizeVar = variantsForColor.find((v) => v.size === size);
                const sizeStock = sizeVar ? Number(sizeVar.stockQuantity) : null;
                const isSizeOut = sizeStock !== null && sizeStock <= 0;

                return (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    disabled={isSizeOut}
                    className={`min-w-12 h-12 px-3.5 text-xs font-black rounded-2xl border-2 transition-all duration-300 flex items-center justify-center active:scale-90 relative ${
                      selectedSize === size
                        ? 'border-black bg-black text-white shadow-lg scale-105'
                        : isSizeOut
                        ? 'border-neutral-200 bg-neutral-100 text-neutral-400 opacity-50 cursor-not-allowed line-through'
                        : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-400'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action CTAs with Curvy Rounded-full Buttons */}
          <div className="space-y-3 pt-2" ref={ctaRef}>
            {isCurrentSelectionOutOfStock ? (
              <div className="w-full py-4 px-6 bg-neutral-100 text-red-600 font-black text-xs sm:text-sm uppercase tracking-wider rounded-full text-center border-2 border-red-200 shadow-sm flex items-center justify-center gap-2">
                <span>Sold Out in {activeColor ? `${activeColor} (${selectedSize})` : selectedSize}</span>
              </div>
            ) : (
              <>
                <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5 pl-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    In Stock: {currentStock > 0 ? `${currentStock} units available` : 'Ready to Dispatch'}
                  </span>
                </div>
                <button
                  onClick={handleAddToCart}
                  className={`w-full py-4 px-6 font-black text-xs sm:text-sm uppercase tracking-wider rounded-full shadow-lg transition-all duration-300 flex items-center justify-center gap-2 ${
                    addedSuccess
                      ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                      : 'bg-neutral-900 hover:bg-black text-white hover:shadow-xl hover:scale-[1.02] active:scale-95'
                  }`}
                >
                  {addedSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>Added to Bag!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to Bag</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleBuyNow}
                  className="w-full py-4 px-6 bg-red-600 hover:bg-red-700 text-white font-black text-xs sm:text-sm uppercase tracking-wider rounded-full shadow-lg hover:shadow-xl hover:shadow-red-600/30 hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-center gap-2"
                >
                  <span>Buy It Now (Fast Checkout)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>


          {/* Curvy Accordions: Description, Garment Specifications, Shipping */}
          <div className="space-y-2">
            <div className="p-3.5 rounded-2xl border border-neutral-200/80 bg-white">
              <button
                onClick={() => setOpenAccordion(openAccordion === 'desc' ? null : 'desc')}
                className="w-full flex items-center justify-between text-xs font-black uppercase tracking-wider text-neutral-900"
              >
                <span>Product Description & Details</span>
                {openAccordion === 'desc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'desc' && (
                <div className="mt-2.5 text-xs text-neutral-600 leading-relaxed space-y-2">
                  {product.description ? (
                    <p className="whitespace-pre-line">{product.description}</p>
                  ) : (
                    <p className="italic text-neutral-400">Sourced and checked by hand at DSS Dubai Sundar, Rasipuram.</p>
                  )}
                  {product.fit && (
                    <ul className="list-disc pl-4 space-y-1 pt-1">
                      <li><strong>Silhouette:</strong> {product.fit}</li>
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Garment Specifications: ONLY render if specifications actually exist */}
            {hasGarmentSpecs && (
              <div className="p-3.5 rounded-2xl border border-neutral-200/80 bg-white">
                <button
                  onClick={() => setOpenAccordion(openAccordion === 'specs' ? null : 'specs')}
                  className="w-full flex items-center justify-between text-xs font-black uppercase tracking-wider text-neutral-900"
                >
                  <span>Garment Specifications & Care</span>
                  {openAccordion === 'specs' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openAccordion === 'specs' && (
                  <div className="mt-2.5 text-xs text-neutral-600 leading-relaxed space-y-1.5">
                    {product.fabric && (
                      <p><strong>Fabric:</strong> {product.fabric}</p>
                    )}
                    {product.gsm && (
                      <p><strong>Fabric Weight:</strong> {product.gsm} GSM</p>
                    )}
                    {product.fit && (
                      <p><strong>Fit:</strong> {product.fit}</p>
                    )}
                    {product.careInstructions && (
                      <p><strong>Wash Care:</strong> {product.careInstructions}</p>
                    )}
                    {product.fabricCare?.composition && (
                      <p><strong>Composition:</strong> {product.fabricCare.composition}</p>
                    )}
                    {product.fabricCare?.weightGsm && (
                      <p><strong>Weight:</strong> {product.fabricCare.weightGsm} GSM</p>
                    )}
                    {product.fabricCare?.careInstructions && (
                      <p><strong>Care:</strong> {product.fabricCare.careInstructions}</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="p-3.5 rounded-2xl border border-neutral-200/80 bg-white">
              <button
                onClick={() => setOpenAccordion(openAccordion === 'shipping' ? null : 'shipping')}
                className="w-full flex items-center justify-between text-xs font-black uppercase tracking-wider text-neutral-900"
              >
                <span>Shipping & 7-Day Exchange</span>
                {openAccordion === 'shipping' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {openAccordion === 'shipping' && (
                <div className="mt-2.5 text-xs text-neutral-600 leading-relaxed space-y-1.5">
                  <p>• Dispatched within 24 hours from our fulfillment hub.</p>
                  <p>• Delivered within 2-4 business days across India via Shiprocket & Delhivery.</p>
                  <p>• 7-Day Easy Doorstep Exchange available in case of sizing or manufacturing defects.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {weave && (
        <section className="ds-pdp-weave">
          <TempleBorder className="ds-temple--sm" />
          <div className="ds-pdp-weave__in">
            <div className="ds-pdp-weave__img">
              <img src={images[1] || weave.img} alt={`${weave.name} close-up`} loading="lazy" decoding="async" />
            </div>
            <div className="ds-pdp-weave__tx">
              <p className="ds-eyebrow">
                <KolamMark size={26} className="is-in" />
                <span>About this weave</span>
              </p>
              <h2 className="ds-h2" style={{ fontSize: 'clamp(30px, 3.4vw, 46px)' }}>
                {weave.name} <span className="ds-script">from {weave.from.split(',')[0]}</span>
              </h2>
              <p className="ds-lead" style={{ margin: 0 }}>{weave.feel}</p>
              <dl>
                <div>
                  <dt>Woven in</dt>
                  <dd>{weave.from}</dd>
                </div>
                <div>
                  <dt>Wear it for</dt>
                  <dd>{weave.best}</dd>
                </div>
                <div>
                  <dt>Care</dt>
                  <dd>{weave.care}</dd>
                </div>
              </dl>
            </div>
          </div>
          <TempleBorder flip className="ds-temple--sm" />
        </section>
      )}

      {/* Verified Customer Reviews Section with Curvy 3xl Cards */}
      <section className="pt-10 border-t border-neutral-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-black text-neutral-900 tracking-tight">
              Customer Reviews ({reviewsData.totalReviews})
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < Math.round(reviewsData.totalReviews > 0 ? reviewsData.averageRating : 5)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-neutral-200'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-neutral-700">
                {reviewsData.totalReviews > 0
                  ? `${reviewsData.averageRating} out of 5 stars (${reviewsData.totalReviews} ${reviewsData.totalReviews === 1 ? 'review' : 'reviews'})`
                  : 'Be the first to review this style'}
              </span>
            </div>
          </div>

          <button
            onClick={() => setShowReviewModal(true)}
            className="px-6 py-2.5 bg-black text-white text-xs font-black uppercase tracking-wider rounded-full hover:bg-neutral-800 transition-all hover:scale-105 active:scale-95 shadow-md self-start sm:self-auto cursor-pointer"
          >
            Write a Review
          </button>
        </div>

        {reviewsData.reviews.length === 0 ? (
          <div className="p-8 sm:p-10 rounded-3xl border border-neutral-200/80 bg-neutral-50/50 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-500 mx-auto flex items-center justify-center">
              <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
            </div>
            <h4 className="text-sm font-black text-neutral-900">No customer reviews yet</h4>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto">
              Be the first to share your experience regarding fabric thickness, stitching, and fit!
            </p>
            <button
              onClick={() => setShowReviewModal(true)}
              className="mt-2 px-5 py-2 bg-neutral-900 text-white text-xs font-bold rounded-full hover:bg-black transition-colors cursor-pointer"
            >
              Share Your Experience
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviewsData.reviews.map((rev) => (
              <div key={rev.id} className="p-5 rounded-3xl border border-neutral-200/80 bg-white space-y-2.5 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div className="flex text-amber-400">
                    {[...Array(5)].map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${idx < (rev.rating || 5) ? 'fill-amber-400 text-amber-400' : 'text-neutral-200'}`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-neutral-400">
                    {rev.created_at ? new Date(rev.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Verified Review'}
                  </span>
                </div>
                {rev.title && (
                  <h4 className="text-xs font-bold text-neutral-900">"{rev.title}"</h4>
                )}
                <p className="text-xs text-neutral-700 leading-relaxed font-medium">"{rev.comment}"</p>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-[11px]">
                  <span className="font-extrabold text-black">{rev.customer_name || 'Verified Customer'}</span>
                  {rev.is_verified_purchase && (
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Verified Buyer</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Related Products Carousel */}
      {relatedProducts.length > 0 && (
        <section className="pt-10 border-t border-neutral-200">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="ds-eyebrow" style={{ margin: '0 0 6px' }}>
                <span>Matching for everyone</span>
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                Complete the family look
              </h2>
            </div>
            <button
              onClick={() => navigate('collection', 'all')}
              className="text-xs font-black text-red-600 hover:underline"
            >
              Explore All ›
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Size Chart Modal */}
      <SizeChartModal
        isOpen={isSizeChartOpen}
        onClose={() => setIsSizeChartOpen(false)}
        productType={product.product_type}
        department={productDepartment(product, collections)}
      />

      {/* Write a Review Modal with Curvy 3xl Box */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !submittingReview && setShowReviewModal(false)} />
          <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl z-10 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="text-base font-black text-neutral-900">Write a Customer Review</h3>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="text-neutral-400 hover:text-black font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            {reviewSuccessMsg ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-black text-neutral-900">Review Submitted!</h4>
                <p className="text-xs text-neutral-500 font-medium">{reviewSuccessMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleAddReview} className="space-y-3.5">
                <div>
                  <label className="text-xs font-bold text-neutral-700">Rating</label>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setNewReview({ ...newReview, rating: starVal })}
                        className="p-1 hover:scale-125 transition-transform cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 ${
                            starVal <= (newReview.rating || 5)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-neutral-200'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-black text-neutral-800">
                      {newReview.rating === 5 ? '5 Stars - Exceptional' :
                       newReview.rating === 4 ? '4 Stars - Very Good' :
                       newReview.rating === 3 ? '3 Stars - Average' :
                       newReview.rating === 2 ? '2 Stars - Fair' : '1 Star - Poor'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Your Full Name</label>
                  <input
                    type="text"
                    required
                    value={newReview.name}
                    onChange={(e) => setNewReview({ ...newReview, name: e.target.value })}
                    placeholder="e.g. Rahul Sharma"
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Headline / Title (Optional)</label>
                  <input
                    type="text"
                    value={newReview.title}
                    onChange={(e) => setNewReview({ ...newReview, title: e.target.value })}
                    placeholder="e.g. Premium fabric & perfect relaxed fit!"
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Order Number (Optional)</label>
                  <input
                    type="text"
                    value={newReview.orderNumber}
                    onChange={(e) => setNewReview({ ...newReview, orderNumber: e.target.value })}
                    placeholder="e.g. DSS-7K2QX9MPLA"
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-semibold"
                  />
                  <p className="text-[10px] text-neutral-400 mt-0.5">Enter order number to display a "Verified Buyer" badge</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-neutral-700">Detailed Feedback</label>
                  <textarea
                    required
                    rows={3}
                    value={newReview.comment}
                    onChange={(e) => setNewReview({ ...newReview, comment: e.target.value })}
                    placeholder="How was the fabric weight, drape, color fastness, and stitching?"
                    className="mt-1 w-full px-4 py-2.5 text-xs border border-neutral-300 rounded-2xl outline-hidden focus:border-black font-medium"
                  />
                </div>

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    disabled={submittingReview}
                    onClick={() => setShowReviewModal(false)}
                    className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-neutral-700 bg-neutral-100 rounded-full hover:bg-neutral-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="flex-1 py-3 text-xs font-black uppercase tracking-wider text-white bg-black rounded-full hover:bg-neutral-800 transition-all active:scale-95 shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {submittingReview ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Publishing...</span>
                      </>
                    ) : (
                      <span>Submit Review</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      </div>
      {!isCurrentSelectionOutOfStock && (
        <div className={`ds-buybar lg:hidden ${showBuyBar ? 'is-on' : ''}`} aria-hidden={!showBuyBar}>
          <div className="ds-buybar__info">
            <b>{product.title}</b>
            <span>
              ₹{Number(product.price).toLocaleString('en-IN')}
              {selectedSize && <small>Size {selectedSize}</small>}
            </span>
          </div>
          <button type="button" onClick={handleAddToCart} tabIndex={showBuyBar ? 0 : -1} className={addedSuccess ? 'is-added' : ''}>
            {addedSuccess ? <CheckCircle2 className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
            <span>{addedSuccess ? 'Added' : 'Add to bag'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
