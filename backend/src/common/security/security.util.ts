import { Logger } from '@nestjs/common';
import * as crypto from 'crypto';

const logger = new Logger('Security');

/** Example values that were published in .env.example / the runbook and must never be used. */
const KNOWN_PUBLIC_VALUES = new Set([
  'dss_textiles_super_secret_jwt_key_2026',
  'dss_textiles_customer_jwt_secret_token_key_2026',
  'dss_textiles_internal_ops_token_2026',
  'admin@db123',
]);

const ephemeralSecrets = new Map<string, string>();

export function isProduction(): boolean {
  return (process.env.NODE_ENV || '').toLowerCase() === 'production';
}

/**
 * Returns a required secret. In production a missing, short or publicly known value
 * stops the server from starting. In development a random per-process secret is used
 * instead (tokens then stop working after a restart, which is fine locally).
 */
export function requireSecret(name: string, value: string | undefined, minLength = 32): string {
  const trimmed = (value || '').trim();
  const problem = !trimmed
    ? 'is not set'
    : KNOWN_PUBLIC_VALUES.has(trimmed)
      ? 'uses a publicly known example value'
      : trimmed.length < minLength
        ? `is shorter than ${minLength} characters`
        : null;

  if (!problem) return trimmed;

  if (isProduction()) {
    throw new Error(`${name} ${problem}. Set a strong random value before starting in production.`);
  }

  if (!ephemeralSecrets.has(name)) {
    ephemeralSecrets.set(name, crypto.randomBytes(48).toString('hex'));
    logger.warn(`${name} ${problem}; using a random development-only secret for this process.`);
  }
  return ephemeralSecrets.get(name)!;
}

/** Constant-time string comparison that tolerates different lengths. */
export function safeEqual(a: string | undefined | null, b: string | undefined | null): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

/** PBKDF2-SHA512 password hash, stored as `pbkdf2$<iterations>$<salt>$<hash>`. */
const PBKDF2_ITERATIONS = 210000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, 'sha512').toString('hex');
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${hash}`;
}

/**
 * Verifies a password against the current format and the older `salt:hash`
 * (PBKDF2, 100k iterations) format used for admins.
 */
export function verifyPasswordHash(password: string, stored: string | null | undefined): boolean {
  if (!stored || typeof password !== 'string') return false;
  try {
    if (stored.startsWith('pbkdf2$')) {
      const [, iterStr, salt, hash] = stored.split('$');
      const iterations = Number(iterStr);
      if (!iterations || !salt || !hash) return false;
      const derived = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512');
      const expected = Buffer.from(hash, 'hex');
      return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
    }
    if (stored.includes(':')) {
      const [salt, hash] = stored.split(':');
      const derived = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');
      const expected = Buffer.from(hash, 'hex');
      return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
    }
  } catch {
    return false;
  }
  return false;
}

/** HS256 JWT helpers (header.payload.signature, base64url). `exp` is in milliseconds. */
export function signJwt(payload: Record<string, unknown>, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

export function verifyJwt<T = any>(token: string, secret: string): T | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h64, p64, sig] = parts;
  try {
    const header = JSON.parse(Buffer.from(h64, 'base64url').toString('utf8'));
    if (header?.alg !== 'HS256') return null;
    const expected = crypto.createHmac('sha256', secret).update(`${h64}.${p64}`).digest('base64url');
    if (!safeEqual(sig, expected)) return null;
    const payload = JSON.parse(Buffer.from(p64, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object') return null;
    if (typeof payload.exp !== 'number' || Date.now() > payload.exp) return null;
    return payload as T;
  } catch {
    return null;
  }
}

/** Unguessable order number, e.g. DSS-7K2QX9MPLA (10 chars from a 32-symbol alphabet = 50 bits). */
const ORDER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateOrderNumber(): string {
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (const b of bytes) out += ORDER_ALPHABET[b % ORDER_ALPHABET.length];
  return `DSS-${out}`;
}

/** Real client IP. Relies on Express `trust proxy` being configured in main.ts. */
export function clientIp(req: any): string {
  return req?.ip || req?.socket?.remoteAddress || 'unknown';
}

/** Masks an email for logs, e.g. j***e@example.com. */
export function maskEmailForLog(email?: string | null): string {
  if (!email || !email.includes('@')) return '***';
  const [local, domain] = email.split('@');
  return `${local[0] || ''}***${local.length > 1 ? local[local.length - 1] : ''}@${domain}`;
}
