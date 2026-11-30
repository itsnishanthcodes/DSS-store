import { mkdirSync, writeFileSync } from 'fs';
import * as path from 'path';
import express from 'express';

/**
 * Local image storage, used only when Supabase Storage is not configured
 * (for example while trying the admin on a laptop). Files go to ./uploads and
 * are served from /uploads on the API server.
 */
export const LOCAL_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,120}$/;

export function saveLocalUpload(bucket: string, filename: string, buffer: Buffer): { path: string; publicUrl: string } {
  const safeBucket = SAFE_SEGMENT.test(bucket) ? bucket : 'images';
  const safeName = SAFE_SEGMENT.test(filename) ? filename : `upload_${Date.now()}`;
  const dir = path.join(LOCAL_UPLOAD_DIR, safeBucket);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, safeName), buffer);
  const origin = (process.env.PUBLIC_API_ORIGIN || `http://localhost:${process.env.PORT || 5000}`).replace(/\/$/, '');
  return { path: `${safeBucket}/${safeName}`, publicUrl: `${origin}/uploads/${safeBucket}/${safeName}` };
}

export function mountLocalUploads(app: { use: (...args: any[]) => any }) {
  app.use(
    '/uploads',
    express.static(LOCAL_UPLOAD_DIR, {
      fallthrough: false,
      index: false,
      dotfiles: 'deny',
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
  );
}
