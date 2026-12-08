// Department banner photos: the two pictures in the top banner of the Men, Women
// and Kids pages. Admins set them in Admin > Department banners; anything left
// empty falls back to the newest product photo, then to a built-in photo.
import { useEffect, useState } from 'react';
import { API_BASE, thumbUrl } from '../config/api';

export const BANNER_SLOTS = ['Left photo', 'Right photo'];

export const BUILT_IN_BANNERS = {
  men: ['/assets/home/door-men.webp', '/assets/home/walk-shirt.webp'],
  women: ['/assets/home/door-women.webp', '/assets/home/walk-saree.webp'],
  kids: ['/assets/home/door-kids.webp', '/assets/home/walk-frock.webp'],
};

export const emptyBanners = () => ({ men: ['', ''], women: ['', ''], kids: ['', ''] });

export function normalizeBanners(raw) {
  const out = emptyBanners();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of Object.keys(out)) {
    const list = Array.isArray(raw[id]) ? raw[id] : [];
    out[id] = [0, 1].map((i) => (typeof list[i] === 'string' ? list[i].trim() : ''));
  }
  return out;
}

const CACHE_KEY = 'dss_dept_banners';
let memo = null; // { banners, at }
let inflight = null;

function readCache() {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return data && data.banners ? { banners: normalizeBanners(data.banners), at: data.at || 0 } : null;
  } catch {
    return null;
  }
}

function load() {
  if (!inflight) {
    inflight = fetch(`${API_BASE}/cms/dept-banners`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        memo = { banners: normalizeBanners(data?.banners), at: Date.now() };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(memo));
        } catch {
          /* storage full or blocked: the in-memory copy is enough */
        }
        return memo.banners;
      })
      .catch(() => (memo || readCache() || { banners: emptyBanners() }).banners)
      .finally(() => {
        // Allow a fresh fetch on the next page view a minute later, so admin changes show up.
        setTimeout(() => (inflight = null), 60_000);
      });
  }
  return inflight;
}

/** Lets the admin page refresh the storefront copy straight after saving. */
export function primeDeptBanners(banners) {
  memo = { banners: normalizeBanners(banners), at: Date.now() };
  inflight = null;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(memo));
  } catch {
    /* ignore */
  }
}

/**
 * Returns { banners, ready }. A cached copy shows at once and refreshes in the background;
 * on a first visit `ready` stays false until the API answers (or 2.5 s pass), so the page
 * never flashes a fallback photo before the admin's choice.
 */
export function useDeptBanners() {
  const [state, setState] = useState(() => {
    const cached = memo || readCache();
    return cached ? { banners: cached.banners, ready: true } : { banners: emptyBanners(), ready: false };
  });
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => alive && setState((s) => (s.ready ? s : { ...s, ready: true })), 2500);
    load().then((banners) => {
      if (!alive) return;
      clearTimeout(timer);
      setState({ banners, ready: true });
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);
  return state;
}

/** srcSet for an admin upload: its 600px thumbnail for small screens, the full photo for large ones. */
export function bannerSrcSet(url) {
  const small = thumbUrl(url);
  return small && small !== url ? `${small} 600w, ${url} 1600w` : undefined;
}
