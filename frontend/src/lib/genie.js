// "Genie" add-to-bag effect. The product photo is redrawn on a fixed, click-through canvas as
// thin slices; the slices nearest the bag icon pinch and leave first, which pulls the picture
// into a funnel that curves into the icon. Nothing in the page layout is touched.
//
// Bag icons are found by [data-cart-target="dock" | "header"], so no coordinates are hardcoded.
import { useSyncExternalStore } from 'react';
import { gsap } from 'gsap';

const MAX_FLIGHTS = 3;
const LAG = 0.42; // how far the far edge trails the near edge (0..1) - this is what makes the funnel

/* ---------- tiny store: units still in the air, and the confirmation toast ---------- */

let state = { pending: 0, toast: null };
const listeners = new Set();

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Cart count for badges: holds back units whose photo hasn't landed yet. */
export function useShownCartCount(total) {
  const pending = useSyncExternalStore(subscribe, () => state.pending);
  return Math.max(0, total - pending);
}

export function useCartToast() {
  return useSyncExternalStore(subscribe, () => state.toast);
}

let toastTimer;
function showToast(title) {
  clearTimeout(toastTimer);
  setState({ toast: { id: Date.now(), title } });
  toastTimer = setTimeout(dismissToast, 2800);
}
export function dismissToast() {
  clearTimeout(toastTimer);
  if (state.toast) setState({ toast: null });
}

/* ---------- geometry helpers ---------- */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function isOnScreen(r) {
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

/** The visible bag icon: bottom dock on small screens, otherwise the header. */
function findTarget() {
  for (const name of ['dock', 'header']) {
    const el = document.querySelector(`[data-cart-target="${name}"]`);
    const icon = el?.querySelector('svg') || el;
    if (icon && isOnScreen(icon.getBoundingClientRect())) return icon;
  }
  return null;
}

function cornerRadii(el, box) {
  const s = getComputedStyle(el);
  return ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map((key) => {
    const raw = String(s[key]).split(' ')[0];
    const n = parseFloat(raw) || 0;
    return raw.endsWith('%') ? (n / 100) * box.width : n;
  });
}

/**
 * Where the photo starts. Normally the on-screen picture itself; if that has scrolled away
 * (e.g. the sticky buy bar on a phone), a small copy lifts off from just above the button.
 */
function startBox(img, anchor) {
  const frame = img.parentElement || img;
  const r = frame.getBoundingClientRect();
  // Only lift what the shopper can see: not the part tucked under the sticky header or off screen.
  const header = document.querySelector('.ds-header')?.getBoundingClientRect();
  const top0 = Math.max(r.top, header && header.top <= 0 ? header.bottom : 0);
  const visible = Math.min(r.bottom, window.innerHeight) - top0;
  if (visible >= r.height * 0.45 || !anchor) {
    return {
      box: { left: r.left, top: top0, width: r.width, height: Math.max(1, visible) },
      full: { width: r.width, height: r.height, offsetY: top0 - r.top },
      radii: cornerRadii(frame, r),
      follow: frame,
    };
  }
  const a = anchor.getBoundingClientRect();
  const width = 112;
  const height = 140;
  const left = Math.min(Math.max(8, a.left + a.width / 2 - width / 2), window.innerWidth - width - 8);
  const top = Math.max(8, a.top - height - 8);
  return { box: { left, top, width, height }, full: { width, height, offsetY: 0 }, radii: [14, 14, 14, 14], follow: null };
}

/** Copy of the photo exactly as shown (object-fit: cover, rounded corners), ready to slice. */
function snapshot(img, box, full, radii, dpr) {
  const scale = Math.min(dpr, 1000 / Math.max(box.width, box.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(box.width * scale));
  canvas.height = Math.max(1, Math.round(box.height * scale));
  const ctx = canvas.getContext('2d');
  // Paint the whole frame, shifted up by whatever part of it isn't being lifted.
  const w = full.width * scale;
  const h = full.height * scale;
  ctx.translate(0, -full.offsetY * scale);
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, radii.map((v) => v * scale));
    ctx.clip();
  }
  const cover = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / cover;
  const sh = h / cover;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
  return { canvas, scale };
}

/* ---------- landing ---------- */

function reactAtTarget(icon, reduced) {
  if (!icon || reduced) return;
  gsap.fromTo(icon, { scale: 1.32 }, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)', overwrite: true, clearProps: 'transform' });

  const r = icon.getBoundingClientRect();
  const glow = document.createElement('div');
  glow.setAttribute('aria-hidden', 'true');
  glow.style.cssText = `position:fixed;left:${r.left + r.width / 2 - 22}px;top:${r.top + r.height / 2 - 22}px;width:44px;height:44px;border-radius:50%;pointer-events:none;z-index:9998;background:radial-gradient(circle, color-mix(in srgb, var(--ds-accent, #c8102e) 45%, transparent) 0%, transparent 70%);`;
  document.body.appendChild(glow);
  gsap.fromTo(glow, { scale: 0.5, opacity: 1 }, { scale: 1.7, opacity: 0, duration: 0.55, ease: 'power2.out', onComplete: () => glow.remove() });
}

/* ---------- flight ---------- */

let flights = 0;

function fly(img, anchor, target, onLand) {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 1024;
  const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 2);

  const { box, full, radii, follow } = startBox(img, anchor);
  const snap = snapshot(img, box, full, radii, dpr);

  const layer = document.createElement('canvas');
  layer.className = 'ds-genie';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
  document.body.appendChild(layer);
  const ctx = layer.getContext('2d');

  const fit = () => {
    const w = Math.round(layer.clientWidth * dpr);
    const h = Math.round(layer.clientHeight * dpr);
    if (layer.width !== w || layer.height !== h) {
      layer.width = w;
      layer.height = h;
    }
  };

  const scroll0 = { x: window.scrollX, y: window.scrollY };
  let drift = { x: 0, y: 0 };

  // Slice rows when the bag is mostly above/below, columns when it is mostly to the side.
  const first = target.getBoundingClientRect();
  const rows =
    Math.abs(first.top + first.height / 2 - (box.top + box.height / 2)) >=
    Math.abs(first.left + first.width / 2 - (box.left + box.width / 2)) * 0.7;
  const length = rows ? box.height : box.width;
  const slices = Math.round(Math.min(lowPower ? 48 : 130, Math.max(32, length / (lowPower ? 8 : 3.5))));

  let aim = first;
  const draw = (t) => {
    fit();
    // Follow the page if it scrolls mid-flight, and re-read the icon (rotation, resize, toolbars).
    if (follow?.isConnected) drift = { x: scroll0.x - window.scrollX, y: scroll0.y - window.scrollY };
    if (target.isConnected) {
      const r = target.getBoundingClientRect();
      if (r.width) aim = r;
    }
    const tx = aim.left + aim.width / 2;
    const ty = aim.top + aim.height / 2;

    const lift = Math.sin(clamp01(t / 0.16) * Math.PI) * 0.035;
    const q = clamp01((t - 0.07) / 0.93);

    const left = box.left + drift.x;
    const top = box.top + drift.y;
    const mainStart = rows ? top : left;
    const crossStart = rows ? left + box.width / 2 : top + box.height / 2;
    const crossSize = rows ? box.width : box.height;
    const mainAim = rows ? ty : tx;
    const crossAim = rows ? tx : ty;

    const towardsStart = mainAim < mainStart + length / 2;
    const near = towardsStart ? mainStart : mainStart + length;
    const dir = towardsStart ? 1 : -1;

    // Arc towards the middle of the screen so even a straight-up path curves.
    const viewCross = rows ? window.innerWidth : window.innerHeight;
    const reach = Math.hypot(tx - (left + box.width / 2), ty - (top + box.height / 2));
    const bulge = (crossStart < viewCross / 2 ? 1 : -1) * Math.min(110, reach * 0.16);

    const tip = Math.min(0.3, 8 / crossSize);
    const point = (u) => {
      const p = clamp01((q - u * LAG) / (1 - LAG));
      const rest = near + dir * u * length;
      return {
        main: lerp(rest, mainAim, smooth(p)),
        cross: lerp(crossStart, crossAim, p * p * (1.6 - 0.6 * p)) + bulge * Math.sin(Math.PI * p) * (1 - 0.35 * p),
        width: crossSize * lerp(1 + lift, tip, smooth(clamp01(p * 1.3))),
      };
    };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, layer.clientWidth, layer.clientHeight);
    ctx.globalAlpha = t < 0.88 ? 1 : lerp(1, 0.15, (t - 0.88) / 0.12);

    const s = snap.scale;
    const srcLength = rows ? snap.canvas.height : snap.canvas.width;
    for (let i = 0; i < slices; i++) {
      const a = point(i / slices);
      const b = point((i + 1) / slices);
      const mid = point((i + 0.5) / slices);
      const dStart = Math.min(a.main, b.main);
      const dLength = Math.abs(b.main - a.main) + 0.7; // overlap hides seams between slices
      const offset = (towardsStart ? i : slices - 1 - i) * (length / slices) * s;
      const sLength = Math.min((length / slices) * s, srcLength - offset);
      if (sLength <= 0) continue;
      // Shear each slice along the curve so the funnel's edges stay smooth instead of stepping.
      const [lo, hi] = a.main <= b.main ? [a, b] : [b, a];
      const slope = (hi.cross - lo.cross) / Math.max(0.5, hi.main - lo.main);
      const edge = lo.cross - mid.width / 2;
      if (rows) {
        ctx.setTransform(dpr, 0, slope * dpr, dpr, edge * dpr, dStart * dpr);
        ctx.drawImage(snap.canvas, 0, offset, snap.canvas.width, sLength, 0, 0, mid.width, dLength);
      } else {
        ctx.setTransform(dpr, slope * dpr, 0, dpr, dStart * dpr, edge * dpr);
        ctx.drawImage(snap.canvas, offset, 0, sLength, snap.canvas.height, 0, 0, dLength, mid.width);
      }
    }
  };

  flights += 1;
  const clock = { t: 0 };
  let done = false;
  let guard;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(guard);
    tween.kill();
    layer.remove();
    flights -= 1;
    onLand();
  };

  draw(0);
  const duration = coarse || lowPower ? 0.72 : 0.86;
  const tween = gsap.to(clock, { t: 1, duration, ease: 'power1.inOut', onUpdate: () => draw(clock.t), onComplete: finish });
  // Animation frames stop in background tabs; never leave the badge waiting.
  guard = setTimeout(finish, duration * 1000 + 600);
}

/**
 * Call once per add-to-bag, in the same event as the cart state update.
 * `from` is the product <img>; `anchor` is the clicked button (used if the photo is off screen).
 */
export function addToBagEffect({ from, anchor, units = 1, title = '' } = {}) {
  if (typeof window === 'undefined') return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const target = findTarget();
  const canFly = !reduced && target && from?.isConnected && from.complete && from.naturalWidth > 0 && flights < MAX_FLIGHTS;

  const land = (held) => {
    if (held) setState({ pending: Math.max(0, state.pending - units) });
    reactAtTarget(findTarget(), reduced);
    showToast(title);
  };

  if (!canFly) {
    land(false);
    return;
  }

  dismissToast();
  setState({ pending: state.pending + units });
  try {
    fly(from, anchor, target, () => land(true));
  } catch {
    // The effect is decoration: if drawing fails, the item is still in the bag.
    land(true);
  }
}
