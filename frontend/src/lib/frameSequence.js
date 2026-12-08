/**
 * Image-sequence player for a scroll-scrubbed canvas.
 *
 * Why it is built this way (each point fixes a measured stutter):
 * - The canvas backing store is capped to the pixels the source actually
 *   has on screen. A 720p clip on a 2x display used to fill a 2864x1800
 *   canvas, so every redraw pushed ~5 MP for no extra detail.
 * - Frames are fetched once as compressed blobs, then decoded off the main
 *   thread with createImageBitmap, already cropped and sized to the canvas.
 *   Drawing is a plain 1:1 copy, and nothing decodes in the middle of a
 *   scroll (plain <img> frames were evicted and re-decoded on the fly).
 * - Only a window of frames around the playhead is kept decoded, plus every
 *   ANCHOR-th frame, so memory stays bounded on phones.
 * - Frames load coarse to fine (every 8th, 4th, 2nd, then the rest), so the
 *   whole scroll range is usable early; a missing frame falls back to the
 *   nearest decoded one, never a blank canvas.
 * - draw() is a no-op unless the frame or blend amount actually changed.
 */

const ANCHOR = 8; // every 8th frame stays decoded
const AHEAD = 14; // frames decoded in the scroll direction
const BEHIND = 6; // and behind it
const FETCHES = 6; // parallel downloads

const supportsBitmap = typeof createImageBitmap === 'function';

function loadImg(blob) {
  return new Promise((ok) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      ok(img);
    };
    img.onerror = () => ok(null);
    img.src = url;
  });
}

export function createFrameSequence(canvas, urls) {
  const n = urls.length;
  const blobs = new Array(n); // compressed bytes (small), kept for the page's life
  const frames = new Array(n); // decoded, canvas-sized frames, or a pending promise
  const ctx = canvas.getContext('2d', { alpha: false });
  let srcW = 0;
  let srcH = 0;
  let crop = null; // { sx, sy, sw, sh, w, h } for the current canvas size
  let gen = 0; // bumps on resize, so stale decodes are thrown away
  let pos = 0; // fractional frame index
  let dir = 1;
  let drawn = '';
  let dead = false;
  let onFirst = null;

  /* ---------- sizing ---------- */

  function layout() {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch || !srcW) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // css px per source px when the source covers the canvas
    const cover = Math.max(cw / srcW, ch / srcH);
    // never store more pixels than the source can fill
    const k = Math.min(dpr, 1 / cover);
    const w = Math.max(1, Math.round(cw * k));
    const h = Math.max(1, Math.round(ch * k));
    const sw = cw / cover;
    const sh = ch / cover;
    const next = { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh, w, h };
    if (crop && crop.w === w && crop.h === h && Math.abs(crop.sw - sw) < 0.5 && Math.abs(crop.sh - sh) < 0.5) return false;
    crop = next;
    canvas.width = w;
    canvas.height = h;
    gen += 1;
    frames.forEach((f) => f?.close?.());
    frames.fill(undefined);
    drawn = '';
    return true;
  }

  /* ---------- decoding ---------- */

  async function decode(i) {
    const blob = blobs[i];
    if (!blob || !crop) return null;
    const g = gen;
    const { sx, sy, sw, sh, w, h } = crop;
    let bmp = null;
    if (supportsBitmap) {
      try {
        bmp = await createImageBitmap(blob, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh), {
          resizeWidth: w,
          resizeHeight: h,
          resizeQuality: 'high',
        });
        bmp.ready = true; // already cropped and sized
      } catch {
        try {
          bmp = await createImageBitmap(blob);
        } catch {
          bmp = null;
        }
      }
    }
    if (!bmp) bmp = await loadImg(blob); // very old browsers
    if (g !== gen || dead) {
      bmp?.close?.();
      return null;
    }
    return bmp;
  }

  function want(i) {
    if (i < 0 || i >= n || !blobs[i] || frames[i]) return;
    const g = gen;
    frames[i] = decode(i).then((bmp) => {
      if (g !== gen) return;
      frames[i] = bmp || undefined;
      // repaints only if this frame is now the best match for the playhead
      if (bmp) draw();
    });
  }

  const isReady = (f) => f && typeof f.then !== 'function';

  function keepWindow() {
    if (!crop) return;
    const c = Math.round(pos);
    const lo = c - (dir > 0 ? BEHIND : AHEAD);
    const hi = c + (dir > 0 ? AHEAD : BEHIND);
    // the nearest frames first
    for (let d = 0; d <= Math.max(AHEAD, BEHIND); d += 1) {
      if (c + d * dir <= hi && c + d * dir >= lo) want(c + d * dir);
      if (c - d * dir <= hi && c - d * dir >= lo) want(c - d * dir);
    }
    for (let i = 0; i < n; i += ANCHOR) want(i);
    // let go of decoded frames far from the playhead
    for (let i = 0; i < n; i += 1) {
      if (i % ANCHOR === 0 || (i >= lo - 2 && i <= hi + 2)) continue;
      const f = frames[i];
      if (isReady(f)) {
        f.close?.();
        frames[i] = undefined;
      }
    }
  }

  /* ---------- drawing ---------- */

  function nearest(i) {
    if (isReady(frames[i])) return i;
    for (let d = 1; d < n; d += 1) {
      if (isReady(frames[i - d])) return i - d;
      if (isReady(frames[i + d])) return i + d;
    }
    return -1;
  }

  function blit(img, alpha) {
    ctx.globalAlpha = alpha;
    if (img.ready) ctx.drawImage(img, 0, 0);
    else {
      const { sx, sy, sw, sh, w, h } = crop;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    }
    ctx.globalAlpha = 1;
  }

  function draw(force = false) {
    if (!crop || dead) return;
    const i = Math.min(n - 1, Math.floor(pos));
    let a = pos - i;
    const base = nearest(i);
    if (base < 0) return;
    const next = base === i && i + 1 < n && isReady(frames[i + 1]) ? i + 1 : -1;
    if (next < 0) a = 0;
    a = Math.round(a * 24) / 24; // blend steps the eye cannot tell apart
    const key = `${base}|${next}|${a}`;
    if (!force && key === drawn) return;
    drawn = key;
    if (a >= 1) {
      blit(frames[next], 1);
      return;
    }
    blit(frames[base], 1);
    if (a > 0) blit(frames[next], a);
  }

  /* ---------- loading ---------- */

  function order() {
    const seen = new Set();
    const out = [];
    [ANCHOR, 4, 2, 1].forEach((step) => {
      for (let i = 0; i < n; i += step) {
        if (!seen.has(i)) {
          seen.add(i);
          out.push(i);
        }
      }
    });
    if (!seen.has(n - 1)) out.splice(1, 0, n - 1);
    return out;
  }

  async function start() {
    const queue = order();
    const first = queue.shift();
    // frame 0 first: it is what the page opens on
    const res = await fetch(urls[first]).catch(() => null);
    if (!res?.ok || dead) return;
    blobs[first] = await res.blob();
    try {
      const probe = await createImageBitmap(blobs[first]);
      srcW = probe.width;
      srcH = probe.height;
      probe.close();
    } catch {
      const img = await loadImg(blobs[first]);
      srcW = img?.naturalWidth || 16;
      srcH = img?.naturalHeight || 9;
    }
    layout();
    frames[first] = await decode(first);
    draw(true);
    onFirst?.();
    const worker = async () => {
      while (queue.length && !dead) {
        const i = queue.shift();
        const r = await fetch(urls[i]).catch(() => null);
        if (r?.ok) blobs[i] = await r.blob();
        if (dead) return;
        // decode it now if it is near the playhead or an anchor
        if (i % ANCHOR === 0 || Math.abs(i - pos) <= AHEAD) want(i);
      }
    };
    await Promise.all(Array.from({ length: FETCHES }, worker));
  }

  start();

  return {
    /** progress 0..1 along the clip */
    seek(p) {
      const next = Math.min(n - 1, Math.max(0, p * (n - 1)));
      if (next !== pos) dir = next > pos ? 1 : -1;
      const moved = Math.round(next) !== Math.round(pos);
      pos = next;
      if (moved) keepWindow();
      draw();
    },
    resize() {
      if (layout()) {
        keepWindow();
        draw(true);
      }
    },
    set onFirstFrame(fn) {
      onFirst = fn;
    },
    destroy() {
      dead = true;
      frames.forEach((f) => f?.close?.());
    },
  };
}
