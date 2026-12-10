// Lightweight first-party analytics: daily visitors and add-to-cart counts.
// The browser keeps a random id in localStorage; the server stores only a salted hash of it.
// Nothing is sent when the browser asks not to be tracked (Do Not Track / Global Privacy Control).
import { API_BASE } from '../config/api';

const VISITOR_KEY = 'dss_visitor_id';

function trackingDisabled() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return true;
  return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
}

function randomId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = randomId();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return undefined; // storage blocked: the server falls back to a same-day anonymous key
  }
}

function send(path, payload) {
  if (trackingDisabled()) return;
  try {
    fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: getVisitorId(), ...payload }),
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  } catch {
    // Tracking must never affect the shopper.
  }
}

/** One page view. Unique daily visitors are worked out on the server. */
export function trackPageView() {
  send('/analytics/visit', {});
}

/** One add-to-cart action for a product. */
export function trackCartAdd(product, size, quantity = 1) {
  if (!product || product.id === undefined || product.id === null) return;
  send('/analytics/cart-add', {
    productId: String(product.id).slice(0, 64),
    productTitle: product.title ? String(product.title).slice(0, 255) : undefined,
    size: size ? String(size).slice(0, 30) : undefined,
    quantity: Math.max(1, Math.min(20, Math.floor(Number(quantity) || 1))),
  });
}
