/**
 * Image-sequence player for a scroll-scrubbed canvas.
 *
 * Why it is built this way (each point fixes a measured stutter or blur):
 * - The canvas is sized to the screen's real pixels (up to 2x), and each
 *   frame is scaled up onto it once, with high-quality smoothing. It used to
 *   be capped at the clip's own pixels and stretched by the browser's quick
 *   bilinear scaling, which looked soft on large and high-density screens.
 * - Each frame is shown on its own. Frames are never cross-faded: blending
 *   two neighbouring frames of a moving camera doubles every edge and cut
 *   the visible detail by about 40% while scrolling.
 * - Frames are fetched once as compressed blobs, then decoded off the main
 *   thread with createImageBitmap, already cropped (and only ever scaled
 *   down, never up, at decode time). Nothing decodes in the middle of a
 *   scroll (plain <img> frames were evicted and re-decoded on the fly).
 * - Only a window of frames around the playhead is kept decoded, plus every
 *   ANCHOR-th frame, so memory stays bounded on phones.
 * - Frames load coarse to fine (every 8th, 4th, 2nd, then the rest), so the
 *   whole scroll range is usable early; a missing frame falls back to the
 *   nearest decoded one, never a blank canvas.
 * - draw() is a no-op unless the frame actually changed.
 */

const ANCHORS = 15; // about this many frames, spread over the clip, stay decoded
const AHEAD = 20; // frames decoded in the scroll direction
const BEHIND = 8; // and behind it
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

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string[]} urls frames in order
 * @param {number[]} [at] optional clip position (0..1) of each frame. Lets a fast part of the
 *   clip (the turn into the lounge) carry extra in-between frames without changing how far
 *   you scroll for it. Without it, frames are spread evenly.
 */
export function createFrameSequence(canvas, urls, at) {
  const n = urls.length;
  const ANCHOR = Math.max(8, Math.round(n / ANCHORS));
  const times = Array.isArray(at) && at.length === n ? at : null;
  // clip position (0..1) -> fractional frame index
  const indexAt = (p) => {
    if (!times) return p * (n - 1);
    if (p <= times[0]) return 0;
    if (p >= times[n - 1]) return n - 1;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= p) lo = mid;
      else hi = mid;
    }
    const span = times[hi] - times[lo] || 1;
    return lo + (p - times[lo]) / span;
  };
  const blobs = new Array(n); // compressed bytes (small), kept for the page's life
  const frames = new Array(n); // decoded, canvas-sized frames, or a pending promise
  const ctx = canvas.getContext('2d', { alpha: false });
  let srcW = 0;
  let srcH = 0;
  let crop = null; // { sx, sy, sw, sh, bw, bh, w, h }: source crop, decoded size, canvas size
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
    // the canvas gets the screen's real pixels, so the browser never stretches it
    const w = Math.max(1, Math.round(cw * dpr));
    const h = Math.max(1, Math.round(ch * dpr));
    const sw = cw / cover;
    const sh = ch / cover;
    // decoded frames keep the crop's own pixels, or fewer when the canvas is smaller
    // (memory stays as it was; the upscale happens once per draw on the GPU)
    const down = Math.min(1, w / sw);
    const bw = Math.max(1, Math.round(sw * down));
    const bh = Math.max(1, Math.round(sh * down));
    const next = { sx: (srcW - sw) / 2, sy: (srcH - sh) / 2, sw, sh, bw, bh, w, h };
    if (crop && crop.w === w && crop.h === h && crop.bw === bw && crop.bh === bh) return false;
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
    const { sx, sy, sw, sh, bw, bh } = crop;
    let bmp = null;
    if (supportsBitmap) {
      try {
        bmp = await createImageBitmap(blob, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh), {
          resizeWidth: bw,
          resizeHeight: bh,
          resizeQuality: 'high',
        });
        bmp.ready = true; // already cropped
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

  function blit(img) {
    const { sx, sy, sw, sh, w, h } = crop;
    // set on every draw: resizing the canvas resets the context state
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (img.ready) ctx.drawImage(img, 0, 0, w, h);
    else ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  }

  function draw(force = false) {
    if (!crop || dead) return;
    // one whole frame at a time, never a blend of two
    const base = nearest(Math.min(n - 1, Math.round(pos)));
    if (base < 0) return;
    const key = String(base);
    if (!force && key === drawn) return;
    drawn = key;
    blit(frames[base]);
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
      const next = Math.min(n - 1, Math.max(0, indexAt(p)));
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
