/**
 * Shrinks admin photos in the browser before upload, so the shop never stores or serves
 * multi-megabyte camera files.
 *
 *   main:  long side at most 1600px, WebP (~0.82 quality)
 *   thumb: long side at most 600px, WebP, uploaded next to the main as NAME-thumb.webp
 *
 * GIF and SVG are left untouched (animation / vector). If the browser can't decode or
 * encode the image, the original file is uploaded unchanged.
 */

const MAIN_MAX = 1600;
const THUMB_MAX = 600;
const QUALITY = 0.82;
const SKIP_TYPES = new Set(['image/gif', 'image/svg+xml']);

function webpName(name, suffix = '') {
  const base = String(name || 'image').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]+/g, '-') || 'image';
  return `${base}${suffix}.webp`;
}

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // fall through to <img> decoding (older Safari)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encode(source, maxSide) {
  const w0 = source.width || source.naturalWidth;
  const h0 = source.height || source.naturalHeight;
  if (!w0 || !h0) throw new Error('empty image');
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));

  if (typeof OffscreenCanvas === 'function') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, w, h);
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY });
    if (blob.type !== 'image/webp') throw new Error('WebP encoding not supported');
    return blob;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', QUALITY));
  if (!blob || blob.type !== 'image/webp') throw new Error('WebP encoding not supported');
  return blob;
}

/**
 * @param {File} file
 * @returns {Promise<{ main: File, thumb: File | null, optimized: boolean }>}
 */
export async function prepareImage(file) {
  if (!file || !String(file.type).startsWith('image/') || SKIP_TYPES.has(file.type)) {
    return { main: file, thumb: null, optimized: false };
  }
  try {
    const source = await decode(file);
    const [mainBlob, thumbBlob] = await Promise.all([encode(source, MAIN_MAX), encode(source, THUMB_MAX)]);
    if (typeof source.close === 'function') source.close();
    // Keep the original if it is already smaller (for example a small, well-compressed WebP).
    const useOriginal = file.type === 'image/webp' && file.size <= mainBlob.size;
    const main = useOriginal ? file : new File([mainBlob], webpName(file.name), { type: 'image/webp' });
    const thumb = new File([thumbBlob], webpName(file.name, '-thumb'), { type: 'image/webp' });
    return { main, thumb, optimized: !useOriginal };
  } catch (err) {
    console.warn('Image could not be optimised in the browser, uploading the original:', err?.message || err);
    return { main: file, thumb: null, optimized: false };
  }
}

/** Builds the FormData for POST /admin/upload (one image + optional thumbnail). */
export async function buildUploadForm(file, bucket) {
  const { main, thumb } = await prepareImage(file);
  const fd = new FormData();
  fd.append('file', main);
  if (thumb) fd.append('thumb', thumb);
  if (bucket) fd.append('bucket', bucket);
  return fd;
}

/**
 * Builds the FormData for POST /admin/upload-multiple. Thumbnails line up with files by
 * index, so a file without one gets no thumbnail (an empty slot would shift the rest).
 * Files that can't be optimised are sent in a separate request by the caller if needed;
 * here they simply go without thumbnails, which only costs the -thumb fallback.
 */
export async function buildMultiUploadForm(files, bucket) {
  const prepared = await Promise.all(Array.from(files).map((f) => prepareImage(f)));
  const allHaveThumbs = prepared.every((p) => p.thumb);
  const fd = new FormData();
  for (const p of prepared) {
    fd.append('files', p.main);
    if (allHaveThumbs) fd.append('thumbs', p.thumb);
  }
  if (bucket) fd.append('bucket', bucket);
  return fd;
}
