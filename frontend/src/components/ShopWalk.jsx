import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createFrameSequence } from '../lib/frameSequence';

gsap.registerPlugin(ScrollTrigger);

/**
 * Scroll walkthrough of the store, shown first on the homepage.
 *
 * Reads /assets/shop-walk/walk.json:
 *   { "frames": [...], "framesMobile": [...] } a rendered video, one image per frame
 *                                              (16:9, plus an optional portrait crop), or
 *   { "photos": [...], "photosMobile": [...] } stills in order (16:9 and 3:4 crops).
 * A frames spec may add "at": [...], the clip position (0..1) of each frame, so fast
 * moments can carry extra in-between frames without changing the scroll timing.
 * Paths are relative to /assets/shop-walk/.
 *
 * Stills are joined with a cinematic "dolly through": the current view pushes
 * in and softens while the next one settles into place, with a slow drift.
 * The last stretch of the scroll shrinks the view into a rounded card on the
 * page colour, so it hands over to the next section without a hard edge.
 */
const BASE = '/assets/shop-walk/';
const FALLBACK = {
  photos: ['/assets/banners/dss/banner-festive-16x9.webp', '/assets/banners/dss/banner-family-16x9.webp'],
};
const WALK_END = 0.9; // share of the scroll spent on the photos; the rest is the hand-off

const CAPTIONS = [
  { from: 0, to: 0.16, kind: 'title' },
  { from: 0.26, to: 0.46, text: 'Every shelf, a story woven in silk.' },
  { from: 0.5, to: 0.68, text: 'Kanchipuram, Banarasi and soft silks, handpicked for every occasion.' },
  { from: 0.72, to: 0.9, kind: 'cta' },
];
const TITLE_FADE = 0.14; // the opening text fades out over this much of the scroll
const FOLLOW_MS = 45; // the footage eases onto the scroll position this fast; long enough to hide frame steps, short enough to feel attached

const resolve = (p) => (p.startsWith('/') || p.startsWith('http') ? p : BASE + p);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep

function loadImage(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => (img.decode ? img.decode().catch(() => {}).then(() => ok(img)) : ok(img));
    img.onerror = () => ok(null);
    img.src = src;
  });
}

function drawCover(ctx, img, w, h, scale = 1, alpha = 1, dx = 0) {
  if (!img || alpha <= 0) return;
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight) * scale;
  const dw = img.naturalWidth * r;
  const dh = img.naturalHeight * r;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (w - dw) / 2 + dx * w, (h - dh) / 2, dw, dh);
  ctx.globalAlpha = 1;
}

export default function ShopWalk({ navigate }) {
  const root = useRef(null);
  const stage = useRef(null);
  const canvas = useRef(null);
  const state = useRef({ mode: 'photos', imgs: [], progress: 0, spec: null, set: '', seq: null });
  const [cap, setCap] = useState(0); // index of the caption on screen, -1 for none
  const [moved, setMoved] = useState(false);
  const [ready, setReady] = useState(false);

  function draw() {
    const c = canvas.current;
    if (!c) return;
    const { imgs, mode, progress, seq } = state.current;
    if (mode === 'frames') {
      seq?.seek(clamp01(progress / WALK_END));
      return;
    }
    const ctx = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    if (!imgs.length) return;
    const p = clamp01(progress / WALK_END);
    ctx.fillStyle = '#1b1414';
    ctx.fillRect(0, 0, w, h);
    const n = imgs.length;
    const u = Math.min(p * n, n - 0.0001);
    const i = Math.floor(u);
    const t = u - i;
    const dir = i % 2 ? -1 : 1; // drift alternates so the motion never feels repetitive
    // current view: slow push-in with drift
    const push = 1 + 0.1 * smooth(t);
    const drift = dir * 0.015 * (t - 0.5);
    const TX = 0.6; // the hand-off to the next photo starts here
    if (i + 1 < n && t > TX) {
      const a = smooth((t - TX) / (1 - TX));
      // outgoing view keeps pushing and softens
      ctx.filter = `blur(${(a * 6 * (w / 1600)).toFixed(1)}px)`;
      drawCover(ctx, imgs[i], w, h, push + 0.12 * a, 1, drift);
      ctx.filter = 'none';
      // incoming view settles from slightly larger into place
      drawCover(ctx, imgs[i + 1], w, h, 1.08 - 0.08 * a, a, -dir * 0.0075 * (1 - a));
    } else {
      drawCover(ctx, imgs[i], w, h, push, 1, drift);
    }
  }

  // Load walk.json (or the banners) and pick the set that fits the screen
  async function loadSet() {
    const c = canvas.current;
    if (!c) return;
    let spec = state.current.spec;
    if (!spec) {
      spec = FALLBACK;
      try {
        const res = await fetch(`${BASE}walk.json`); // preloaded by index.html
        if (res.ok) spec = await res.json();
      } catch {
        // keep fallback
      }
      state.current.spec = spec;
    }
    const portrait = c.clientWidth / Math.max(1, c.clientHeight) < 0.9;
    const mode = spec.frames?.length ? 'frames' : 'photos';
    let list = mode === 'frames' ? spec.frames : spec.photos || FALLBACK.photos;
    let set = 'main';
    const mobileList = mode === 'frames' ? spec.framesMobile : spec.photosMobile;
    if (portrait && mobileList?.length) {
      list = mobileList;
      set = 'mobile';
    }
    if (state.current.set === set) return;
    state.current.set = set;
    const urls = list.map(resolve);
    if (mode === 'frames') {
      state.current.seq?.destroy();
      const seq = createFrameSequence(c, urls, spec.at); // `at`: clip position of each frame, shared by both crops
      seq.onFirstFrame = () => setReady(true);
      state.current = { ...state.current, mode, imgs: [], seq };
      draw();
      return;
    }
    const first = await loadImage(urls[0]);
    state.current = { ...state.current, mode, imgs: [first].filter(Boolean) };
    setReady(true);
    draw();
    const rest = await Promise.all(urls.slice(1).map(loadImage));
    if (state.current.set !== set) return;
    state.current.imgs = [first, ...rest].filter(Boolean);
    draw();
  }

  // Canvas sizing (and switching between desktop and phone crops)
  useEffect(() => {
    const c = canvas.current;
    if (!c) return undefined;
    const fit = () => {
      if (state.current.mode === 'frames') {
        state.current.seq?.resize(); // the player sizes its own canvas
      } else {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = Math.round(c.clientWidth * dpr);
        c.height = Math.round(c.clientHeight * dpr);
        draw();
      }
      loadSet();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => {
      ro.disconnect();
      state.current.seq?.destroy();
      state.current.seq = null;
      state.current.set = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll scrub
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const over = (on) => document.documentElement.classList.toggle('ds-over-walk', on);
    let lastCap = 0;
    let wasMoved = false;
    let lastOver = null;
    const css = {}; // last value written for each custom property
    const setVar = (name, v) => {
      const s = v.toFixed(3);
      if (css[name] === s) return;
      css[name] = s;
      stage.current?.style.setProperty(name, s);
    };
    // The footage follows the scroll through one rAF loop with a very short
    // ease (FOLLOW_MS) that only runs while it is catching up. The text,
    // hand-off and pin read the real scroll position, so nothing lags.
    let shown = 0;
    let target = 0;
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = 0;
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      shown += (target - shown) * (1 - Math.exp(-dt / FOLLOW_MS));
      if (Math.abs(target - shown) < 0.0004) shown = target;
      state.current.progress = shown;
      draw();
      if (shown !== target) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    // Start the walkthrough at the very top of the page, under the top bar and
    // header, so it is already pinned before the first scroll. Otherwise it
    // begins a bar's height down and a quick wheel/fling scrolls it past the
    // pin point for a frame before it locks, showing a light strip at the
    // bottom. Re-measured on every refresh (resize, font load).
    const flush = () => {
      const cur = parseFloat(getComputedStyle(el).marginTop) || 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      if (Math.abs(top) > 0.1) el.style.marginTop = `${cur - top}px`;
    };
    flush();
    ScrollTrigger.addEventListener('refreshInit', flush);
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top top',
        end: '+=380%',
        pin: stage.current,
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          target = p;
          // a big jump (fast fling, anchor link) lands at once instead of rewinding the clip on screen
          if (Math.abs(target - shown) > 0.25) shown = target;
          if (!raf) raf = requestAnimationFrame(tick);
          // everything below runs without React re-renders or style writes unless something changes
          const exit = clamp01((p - WALK_END) / (1 - WALK_END));
          setVar('--exit', smooth(exit));
          setVar('--intro', smooth(clamp01(p / TITLE_FADE)));
          setVar('--walk', clamp01(p / WALK_END));
          const on = exit < 0.45;
          if (on !== lastOver) {
            lastOver = on;
            over(on);
          }
          const idx = CAPTIONS.findIndex((c) => p >= c.from && p < c.to);
          if (idx !== lastCap) {
            lastCap = idx;
            setCap(idx);
          }
          if (!wasMoved && p > 0.02) {
            wasMoved = true;
            setMoved(true);
          }
        },
      });
      // float the header over the photo while the walkthrough is in view
      const st = ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top+=80',
        onToggle: (self) => over(self.isActive),
        onRefresh: (self) => over(self.isActive),
      });
      over(st.isActive || window.scrollY < 10);
    }, el);
    return () => {
      cancelAnimationFrame(raf);
      ScrollTrigger.removeEventListener('refreshInit', flush);
      ctx.revert();
      el.style.marginTop = '';
      over(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="ds-shopwalk" ref={root} aria-label="Walk into our store">
      <div className="ds-shopwalk__stage" ref={stage}>
        <div className="ds-shopwalk__frame">
          <canvas ref={canvas} className="ds-shopwalk__canvas" role="img" aria-label="Photos of our store, from the street to the inside" data-ready={ready || undefined} />
          <div className="ds-shopwalk__shade" />

          <div className="ds-shopwalk__copy ds-wrap">
            <div className="ds-shopwalk__title is-on is-revealed">
              <p className="ds-shopwalk__kicker">Dubai Sundar Silks &amp; Readymades</p>
              <h1>
                More than
                <br />
                <span className="ds-script">a store</span>
              </h1>
              <p className="ds-shopwalk__lead">Scroll to step inside our shop in Rasipuram.</p>
              <div className="ds-shopwalk__btns">
                <button type="button" className="ds-shopwalk__pill" onClick={() => navigate('collection', 'all')}>
                  Explore collections <ArrowRight size={16} />
                </button>
              </div>
            </div>

            {CAPTIONS.map((c, i) =>
              c.text ? (
                <p key={c.from} className={`ds-shopwalk__caption ${cap === i ? 'is-on' : ''}`}>
                  {c.text}
                </p>
              ) : null
            )}

            <div className={`ds-shopwalk__end ${cap === 3 ? 'is-on' : ''}`}>
              <p className="ds-shopwalk__kicker">Welcome in</p>
              <h2>
                Find your <span className="ds-script">piece</span>
              </h2>
              <div className="ds-shopwalk__btns">
                {['men', 'women', 'kids'].map((d) => (
                  <button type="button" key={d} className="ds-shopwalk__pill is-ghost" onClick={() => navigate('department', d)}>
                    {d[0].toUpperCase() + d.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className={`ds-shopwalk__cue ${moved ? 'is-gone' : ''}`}>
            <span>Scroll to walk in</span>
            <ChevronDown size={18} />
          </div>
          <div className="ds-shopwalk__meter">
            <i />
          </div>
        </div>
      </div>
    </section>
  );
}
