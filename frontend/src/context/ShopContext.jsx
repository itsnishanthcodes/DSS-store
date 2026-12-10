import React, { createContext, useContext, useState, useEffect } from 'react';
import { API_BASE } from '../config/api';
import { trackCartAdd } from '../lib/shopPulse';
import { addToBagEffect } from '../lib/genie';
// The demo catalogue (../data/seedCatalog) is imported dynamically, and only in development
// or with VITE_DEMO_CATALOG=true, so it never ships in the production bundle.
const DEMO_CATALOG_ALLOWED = import.meta.env.DEV || import.meta.env.VITE_DEMO_CATALOG === 'true';
const CATALOG_PAGE_SIZE = 100; // matches the API's maximum page size
const CATALOG_MAX_PAGES = 50; // safety stop: 5,000 products

const ShopContext = createContext();

const FREE_SHIPPING_THRESHOLD = 499;

export function parseRouteFromLocation(pathname) {
  if (typeof window === 'undefined') {
    return { page: 'home', param: null };
  }
  const fullPath = pathname !== undefined ? pathname : window.location.pathname;
  const cleanPath = (fullPath || '/').replace(/^\/+|\/+$/g, '').split('?')[0];

  if (!cleanPath) {
    return { page: 'home', param: null };
  }

  const parts = cleanPath.split('/');
  const section = parts[0]?.toLowerCase();
  const param = parts.slice(1).join('/') || null;

  switch (section) {
    case 'admin':
      return { page: 'admin', param: null };
    case 'men':
    case 'women':
    case 'kids':
      return { page: 'department', param: section };
    case 'checkout':
      return { page: 'checkout', param: null };
    case 'track':
    case 'track-order':
      return { page: 'track-order', param: null };
    case 'wishlist':
      return { page: 'wishlist', param: null };
    case 'about':
    case 'about-us':
      return { page: 'about-us', param: null };
    case 'contact':
    case 'contact-us':
      return { page: 'contact-us', param: null };
    case 'product':
    case 'products':
      return { page: 'product', param: param ? decodeURIComponent(param) : null };
    case 'collection':
    case 'collections':
    case 'category':
    case 'categories':
    case 'shop':
      return { page: 'collection', param: param ? decodeURIComponent(param) : 'all' };
    default:
      return { page: 'home', param: null };
  }
}

const CATALOG_SNAPSHOT_KEY = 'dss_catalog_snapshot_v1';
const CATALOG_SNAPSHOT_MAX_AGE_MS = 30 * 60 * 1000; // 30 min; always revalidated on load
let catalogSnapshotMemo;

function readCatalogSnapshot() {
  if (catalogSnapshotMemo !== undefined) return catalogSnapshotMemo;
  catalogSnapshotMemo = null;
  try {
    const raw = localStorage.getItem(CATALOG_SNAPSHOT_KEY);
    if (raw) {
      const snap = JSON.parse(raw);
      if (
        snap &&
        Array.isArray(snap.products) &&
        Array.isArray(snap.collections) &&
        Date.now() - (snap.savedAt || 0) < CATALOG_SNAPSHOT_MAX_AGE_MS
      ) {
        catalogSnapshotMemo = snap;
      }
    }
  } catch {
    // ignore corrupt / unavailable storage
  }
  return catalogSnapshotMemo;
}

function writeCatalogSnapshot(products, collections) {
  try {
    localStorage.setItem(
      CATALOG_SNAPSHOT_KEY,
      JSON.stringify({ savedAt: Date.now(), products, collections })
    );
  } catch {
    // quota exceeded or storage disabled: snapshot is only an optimisation
  }
}

export function ShopProvider({ children }) {
  // Navigation / View state synchronized with browser URL and history
  const [currentView, setCurrentView] = useState(() => parseRouteFromLocation());

  // Listen to browser Back and Forward navigation events
  useEffect(() => {
    // Ensure initial entry has state object attached
    const initialView = parseRouteFromLocation();
    try {
      if (!window.history.state || !window.history.state.page) {
        window.history.replaceState(
          { page: initialView.page, param: initialView.param },
          '',
          window.location.href
        );
      }
    } catch (e) {}

    const handlePopState = (event) => {
      if (event.state && event.state.page) {
        setCurrentView({
          page: event.state.page,
          param: event.state.param !== undefined ? event.state.param : null,
        });
      } else {
        const view = parseRouteFromLocation(window.location.pathname);
        setCurrentView(view);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Dynamic Catalog data synchronized with Backend API
  // Stale-while-revalidate: hydrate instantly from the last catalog snapshot,
  // then refresh from the API in the background.
  // The demo catalog (src/data/seedCatalog.js) is only used in development or when
  // VITE_DEMO_CATALOG=true. In production a failed load shows an error with a retry,
  // never demo products.
  const [products, setProducts] = useState(() => readCatalogSnapshot()?.products || []);
  const [collections, setCollections] = useState(() => readCatalogSnapshot()?.collections || []);
  const [usingSeedCatalog, setUsingSeedCatalog] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(() => !readCatalogSnapshot());
  const [catalogError, setCatalogError] = useState(null);

  const [storeInfo] = useState({
    name: 'DSS Dubai Sundar',
    shortName: 'DSS',
    tagline: 'Textiles for the whole family',
    location: 'Rasipuram, Tamil Nadu',
    announcements: [
      'Free delivery across India on orders over ₹499',
      'New festive sarees, kurtas and pattu pavadai are in',
      'Cash on delivery available on almost every pin code',
      '7-day doorstep exchange on size issues',
    ],
    couriers: [
      { name: 'Shiprocket Express', code: 'shiprocket', avg_days: '2-3 Days', rating: '4.8/5' },
      { name: 'Delhivery Surface', code: 'delhivery', avg_days: '3-4 Days', rating: '4.9/5' }
    ]
  });

  const [banners] = useState([
    {
      id: 'banner-1',
      title: 'THE FESTIVE EDIT',
      subtitle: 'Silk sarees, kurta sets and pattu pavadai for the whole family',
      cta: 'SHOP NEW DROP',
      collection: 'sarees',
      image: '/assets/banners/dss/banner-festive-16x9.webp'
    },
    {
      id: 'banner-2',
      title: 'ONE STORE FOR THE FAMILY',
      subtitle: 'Handloom shirts, block-print kurtis and soft frocks for the little ones',
      cta: 'SHOP NEW ARRIVALS',
      collection: 'group-newarrivals',
      image: '/assets/banners/dss/banner-family-16x9.webp'
    }
  ]);

  // Sync catalog from live NestJS backend API
  // Explicit refreshes (after an admin edit or a placed order) revalidate with the
  // server instead of reusing the browser's short-lived HTTP cache entry.
  const refreshCatalog = async ({ allowHttpCache = false } = {}) => {
    const fetchOpts = allowHttpCache ? undefined : { cache: 'no-cache' };
    const getJson = async (url) => {
      const res = await fetch(url, fetchOpts);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.replace(API_BASE, '')}`);
      return res.json();
    };
    try {
      // Page through the whole catalogue (the API caps a page at CATALOG_PAGE_SIZE).
      const [firstPage, catData] = await Promise.all([
        getJson(`${API_BASE}/catalog/products?limit=${CATALOG_PAGE_SIZE}&page=1`),
        getJson(`${API_BASE}/catalog/categories`),
      ]);
      const totalPages = Math.min(Number(firstPage.pagination?.totalPages) || 1, CATALOG_MAX_PAGES);
      const rest = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
          getJson(`${API_BASE}/catalog/products?limit=${CATALOG_PAGE_SIZE}&page=${i + 2}`)
        )
      );
      const nextProducts = [firstPage, ...rest].flatMap((pg) => (Array.isArray(pg.data) ? pg.data : []));
      const nextCollections = Array.isArray(catData) ? catData : [];

      if (nextProducts.length === 0 && DEMO_CATALOG_ALLOWED) {
        await loadDemoCatalog('the API returned an empty catalogue');
      } else {
        setProducts(nextProducts);
        setCollections(nextCollections);
        setUsingSeedCatalog(false);
        writeCatalogSnapshot(nextProducts, nextCollections);
      }
      setCatalogError(null);
    } catch (e) {
      if (DEMO_CATALOG_ALLOWED) {
        await loadDemoCatalog(e.message);
      } else {
        // Production: keep whatever is already on screen (a recent snapshot) and report the error.
        console.warn('Catalogue could not be loaded:', e.message);
        setCatalogError(e.message || 'Could not load the catalogue');
      }
    } finally {
      setCatalogLoading(false);
    }
  };

  // Development only: the demo catalogue is loaded on demand so it is never part of the production bundle.
  const loadDemoCatalog = async (reason) => {
    console.warn(`Showing the demo catalogue (${reason}).`);
    const { SEED_CATEGORIES, SEED_PRODUCTS } = await import('../data/seedCatalog');
    setProducts(SEED_PRODUCTS);
    setCollections(SEED_CATEGORIES);
    setUsingSeedCatalog(true);
    setCatalogError(null);
  };

  const retryCatalog = () => {
    setCatalogLoading(true);
    return refreshCatalog();
  };

  useEffect(() => {
    refreshCatalog({ allowHttpCache: true });
  }, []);

  // Cart state persisted in localStorage
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('dss_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Wishlist state persisted in localStorage
  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('dss_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // UI Drawer & Modal states
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Active coupon
  const [activeCoupon, setActiveCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');

  // Selected courier partner
  const [selectedCourier, setSelectedCourier] = useState('shiprocket');

  // User orders persisted in localStorage
  const [orders, setOrders] = useState(() => {
    try {
      const saved = localStorage.getItem('dss_orders');
      if (saved) return JSON.parse(saved);
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('dss_cart', JSON.stringify(cart));
    } catch (e) {
      console.error(e);
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('dss_wishlist', JSON.stringify(wishlist));
    } catch (e) {
      console.error(e);
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      localStorage.setItem('dss_orders', JSON.stringify(orders));
    } catch (e) {
      console.error(e);
    }
  }, [orders]);

  // Cart actions
  // `effect` = { from: <img>, anchor: <button> } plays the fly-into-bag animation; false skips it.
  const addToCart = (product, size = 'M', quantity = 1, color = null, effect = {}) => {
    trackCartAdd(product, size, quantity);
    if (effect) addToBagEffect({ ...effect, units: quantity, title: product.title });
    setCart((prev) => {
      const selectedColor = color || (product.colors?.[0] || null);
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && item.size === size && item.color === selectedColor
      );
      if (existingIndex > -1) {
        // New object, not +=: StrictMode runs updaters twice and would double the quantity.
        return prev.map((item, i) => (i === existingIndex ? { ...item, quantity: item.quantity + quantity } : item));
      }
      return [
        ...prev,
        {
          cartItemId: `${product.id}-${size}-${selectedColor || 'def'}-${Date.now()}`,
          productId: product.id,
          title: product.title,
          handle: product.handle,
          size,
          color: selectedColor,
          price: product.price,
          compare_at_price: product.compare_at_price,
          image: product.images?.[0] || '',
          quantity
        }
      ];
    });
  };

  const updateQuantity = (cartItemId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId === cartItemId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (cartItemId) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  // Coupons: Dynamic API evaluation with reliable client-side fallback
  const applyCoupon = async (code, options = {}) => {
    if (!code || !code.trim()) {
      setCouponError('Please enter a coupon code');
      return false;
    }
    const clean = code.trim().toUpperCase();
    setCouponError('');

    if (cart.length === 0) {
      setCouponError('Your bag is empty. Add items first.');
      return false;
    }

    // Try backend promotion engine first
    try {
      const res = await fetch(`${API_BASE}/cart/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: String(i.productId || i.id),
            title: i.title || 'Apparel Item',
            price: Number(i.price || 0),
            quantity: Number(i.quantity || 1),
            size: i.size,
            color: i.color,
          })),
          couponCode: clean,
          paymentMethod: options.paymentMethod || 'razorpay',
          customerEmail: options.customerEmail || '',
          customerPhone: options.customerPhone || '',
          pincode: options.pincode || '',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.couponApplied) {
          setActiveCoupon({
            code: data.couponApplied.code,
            discountAmount: Number(data.couponApplied.discountAmount || 0),
            description: data.couponApplied.description || '',
            label: `₹${data.couponApplied.discountAmount} OFF`,
            type: 'backend',
            optionsSnapshot: options,
          });
          setCouponError('');
          return true;
        } else if (data.couponError) {
          setActiveCoupon(null);
          setCouponError(data.couponError);
          return false;
        }
      }
    } catch (err) {
      console.warn('Backend calculate offline or error, falling back to local verification:', err);
    }

    // Offline / Fallback verification
    const currentSubtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);
    const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);

    if (clean === 'DSS10') {
      const disc = Math.round((currentSubtotal * 10) / 100);
      setActiveCoupon({
        code: 'DSS10',
        type: 'percent',
        value: 10,
        discountAmount: disc,
        label: '10% OFF',
        optionsSnapshot: options,
      });
      return true;
    } else if (clean === 'PREPAID10') {
      if (options.paymentMethod && options.paymentMethod === 'cod') {
        setActiveCoupon(null);
        setCouponError('PREPAID10 is valid only on online prepaid payments.');
        return false;
      }
      const disc = Math.round((currentSubtotal * 10) / 100);
      setActiveCoupon({
        code: 'PREPAID10',
        type: 'percent',
        value: 10,
        discountAmount: disc,
        label: '10% OFF on Prepaid',
        optionsSnapshot: options,
      });
      return true;
    } else if (clean === 'COMBO100') {
      if (currentSubtotal < 999) {
        setActiveCoupon(null);
        setCouponError('Coupon COMBO100 requires a minimum cart value of ₹999.');
        return false;
      }
      setActiveCoupon({
        code: 'COMBO100',
        type: 'flat',
        value: 100,
        discountAmount: 100,
        label: '₹100 OFF Flat',
        optionsSnapshot: options,
      });
      return true;
    } else if (clean === 'BUY3GET1') {
      if (totalQty < 4) {
        setActiveCoupon(null);
        setCouponError('Coupon BUY3GET1 requires at least 4 items in cart.');
        return false;
      }
      const prices = [];
      cart.forEach((item) => {
        for (let k = 0; k < item.quantity; k++) prices.push(Number(item.price || 0));
      });
      prices.sort((a, b) => a - b);
      const freePrice = prices[0] || 0;
      setActiveCoupon({
        code: 'BUY3GET1',
        type: 'bxgy',
        value: freePrice,
        discountAmount: freePrice,
        label: 'Buy 3 Get 1 Free',
        optionsSnapshot: options,
      });
      return true;
    } else if (clean === 'WELCOME150') {
      if (currentSubtotal < 899) {
        setActiveCoupon(null);
        setCouponError('Coupon WELCOME150 requires a minimum order value of ₹899.');
        return false;
      }
      setActiveCoupon({
        code: 'WELCOME150',
        type: 'flat',
        value: 150,
        discountAmount: 150,
        label: '₹150 OFF Welcome',
        optionsSnapshot: options,
      });
      return true;
    }

    setActiveCoupon(null);
    setCouponError('Invalid coupon code. Try DSS10, COMBO100, or BUY3GET1');
    return false;
  };

  const removeCoupon = () => {
    setActiveCoupon(null);
    setCouponError('');
  };

  // Synchronize applied coupon whenever cart items or quantities change
  useEffect(() => {
    if (!activeCoupon) return;
    if (cart.length === 0) {
      setActiveCoupon(null);
      setCouponError('');
      return;
    }

    const revalidate = async () => {
      try {
        const res = await fetch(`${API_BASE}/cart/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.map((i) => ({
              productId: String(i.productId || i.id),
              title: i.title || 'Apparel Item',
              price: Number(i.price || 0),
              quantity: Number(i.quantity || 1),
              size: i.size,
              color: i.color,
            })),
            couponCode: activeCoupon.code,
            paymentMethod: activeCoupon.optionsSnapshot?.paymentMethod || 'razorpay',
            customerEmail: activeCoupon.optionsSnapshot?.customerEmail || '',
            customerPhone: activeCoupon.optionsSnapshot?.customerPhone || '',
            pincode: activeCoupon.optionsSnapshot?.pincode || '',
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.couponApplied) {
            setActiveCoupon((prev) =>
              prev
                ? {
                    ...prev,
                    discountAmount: Number(data.couponApplied.discountAmount || 0),
                    description: data.couponApplied.description || prev.description,
                    label: `₹${data.couponApplied.discountAmount} OFF`,
                  }
                : null
            );
            setCouponError('');
          } else if (data.couponError) {
            setCouponError(data.couponError);
            setActiveCoupon((prev) =>
              prev
                ? {
                    ...prev,
                    discountAmount: 0,
                    label: 'Condition not met',
                  }
                : null
            );
          }
        }
      } catch (e) {
        // Fallback local re-evaluation
        const sub = cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);
        const qty = cart.reduce((sum, item) => sum + item.quantity, 0);
        if (activeCoupon.code === 'DSS10') {
          setActiveCoupon((prev) => (prev ? { ...prev, discountAmount: Math.round((sub * 10) / 100) } : null));
        } else if (activeCoupon.code === 'COMBO100') {
          if (sub < 999) {
            setCouponError('Coupon COMBO100 requires a minimum cart value of ₹999.');
            setActiveCoupon((prev) => (prev ? { ...prev, discountAmount: 0 } : null));
          } else {
            setCouponError('');
            setActiveCoupon((prev) => (prev ? { ...prev, discountAmount: 100 } : null));
          }
        } else if (activeCoupon.code === 'BUY3GET1') {
          if (qty < 4) {
            setCouponError('Coupon BUY3GET1 requires at least 4 items in cart.');
            setActiveCoupon((prev) => (prev ? { ...prev, discountAmount: 0 } : null));
          } else {
            setCouponError('');
            const prices = [];
            cart.forEach((it) => {
              for (let k = 0; k < it.quantity; k++) prices.push(Number(it.price || 0));
            });
            prices.sort((a, b) => a - b);
            setActiveCoupon((prev) => (prev ? { ...prev, discountAmount: prices[0] || 0 } : null));
          }
        }
      }
    };

    const timer = setTimeout(revalidate, 250);
    return () => clearTimeout(timer);
  }, [cart]);

  // Cart calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartMspTotal = cart.reduce((sum, item) => sum + item.compare_at_price * item.quantity, 0);
  const totalSavings = cartMspTotal - cartSubtotal;

  let discountAmount = 0;
  if (activeCoupon) {
    if (typeof activeCoupon.discountAmount === 'number') {
      discountAmount = activeCoupon.discountAmount;
    } else if (activeCoupon.type === 'percent') {
      discountAmount = Math.round((cartSubtotal * activeCoupon.value) / 100);
    } else if (activeCoupon.type === 'flat' || activeCoupon.type === 'bxgy') {
      discountAmount = Math.min(activeCoupon.value || 0, cartSubtotal);
    }
  }
  discountAmount = Math.min(discountAmount, cartSubtotal);

  const shippingFee = cartSubtotal >= FREE_SHIPPING_THRESHOLD || cartSubtotal === 0 ? 0 : 49;
  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);
  const freeShippingProgress = Math.min(100, Math.round((cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const grandTotal = Math.max(0, cartSubtotal - discountAmount + shippingFee);
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Pincode checker helper
  const checkPincode = (pin) => {
    const pinStr = String(pin).trim();
    if (pinStr.length !== 6 || !/^\d+$/.test(pinStr)) {
      return { valid: false, message: 'Please enter a valid 6-digit Pincode' };
    }

    const firstDigit = pinStr[0];
    const citiesMap = {
      '1': { city: 'Delhi / NCR', days: 2 },
      '2': { city: 'Uttar Pradesh / Uttarakhand', days: 3 },
      '3': { city: 'Gujarat / Rajasthan', days: 3 },
      '4': { city: 'Maharashtra / Goa', days: 3 },
      '5': { city: 'Telangana / Andhra Pradesh', days: 2 },
      '6': { city: 'Tamil Nadu / Kerala (Next Day dispatch)', days: 1 },
      '7': { city: 'West Bengal / Odisha', days: 4 },
      '8': { city: 'Bihar / Jharkhand', days: 4 }
    };

    const info = citiesMap[firstDigit] || { city: 'India Metro / Urban', days: 3 };
    const date = new Date(Date.now() + (info.days + 1) * 24 * 3600 * 1000);
    const dateFormatted = date.toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });

    return {
      valid: true,
      city: info.city,
      days: info.days,
      estimatedDelivery: dateFormatted,
      codAvailable: true,
      shiprocketAvailable: true,
      delhiveryAvailable: true
    };
  };

  // Place order helper
  const placeOrder = (orderData) => {
    const newOrder = {
      orderNumber: `DSS-${Math.floor(10000 + Math.random() * 90000)}`,
      items: [...cart],
      subtotal: cartSubtotal,
      discount: discountAmount,
      shipping: shippingFee,
      total: grandTotal,
      courier: selectedCourier === 'shiprocket' ? 'Shiprocket Express' : 'Delhivery Surface',
      courierCode: selectedCourier,
      trackingNumber: `${selectedCourier === 'shiprocket' ? 'SR' : 'DL'}-${Math.floor(10000000 + Math.random() * 90000000)}`,
      status: 'Order Placed',
      statusStep: 1,
      customerName: orderData.name,
      phone: orderData.phone,
      address: orderData.address,
      city: orderData.city,
      pincode: orderData.pincode,
      paymentMethod: orderData.paymentMethod,
      createdAt: new Date().toISOString(),
      estimatedDelivery: new Date(Date.now() + 3 * 24 * 3600 * 1000).toLocaleDateString('en-IN', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      })
    };

    setOrders((prev) => [newOrder, ...prev]);
    clearCart();
    setIsCartOpen(false);
    setIsCheckoutOpen(false);
    return newOrder;
  };

  // Router navigation helper synchronized with History API
  const navigate = (page, param = null) => {
    let url = '/';
    if (page === 'home') {
      url = '/';
    } else if (page === 'product') {
      url = param ? `/product/${encodeURIComponent(param)}` : '/';
    } else if (page === 'collection') {
      url = param && param !== 'all' ? `/collection/${encodeURIComponent(param)}` : '/collection/all';
    } else {
      url = param ? `/${page}/${encodeURIComponent(param)}` : `/${page}`;
    }

    if (typeof window !== 'undefined') {
      try {
        if (window.location.pathname !== url) {
          window.history.pushState({ page, param }, '', url);
        }
      } catch (e) {}
    }

    setCurrentView({ page, param });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ShopContext.Provider
      value={{
        currentView,
        navigate,
        products,
        usingSeedCatalog,
        collections,
        storeInfo,
        banners,
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartSubtotal,
        cartMspTotal,
        totalSavings,
        discountAmount,
        shippingFee,
        freeShippingRemaining,
        freeShippingProgress,
        FREE_SHIPPING_THRESHOLD,
        grandTotal,
        totalCartCount,
        wishlist,
        toggleWishlist,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        searchQuery,
        setSearchQuery,
        isCheckoutOpen,
        setIsCheckoutOpen,
        activeCoupon,
        couponError,
        applyCoupon,
        removeCoupon,
        selectedCourier,
        setSelectedCourier,
        checkPincode,
        orders,
        placeOrder,
        refreshCatalog,
        catalogLoading,
        catalogError,
        retryCatalog
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
}
