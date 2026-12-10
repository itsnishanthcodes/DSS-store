// Admin session helpers: spot an expired or rejected admin token and sign the admin out.
import { API_BASE } from '../config/api';

export const ADMIN_TOKEN_KEY = 'dss_admin_token';
export const ADMIN_USER_KEY = 'dss_admin_user';

/** Reads `exp` from a JWT. The API signs `exp` in milliseconds; seconds are handled too. */
export function getTokenExpiry(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    const exp = Number(payload?.exp);
    if (!Number.isFinite(exp) || exp <= 0) return null;
    return exp < 1e12 ? exp * 1000 : exp;
  } catch {
    return null;
  }
}

/** True when the token is missing, unreadable, or past its expiry (with a small safety margin). */
export function isTokenExpired(token, marginMs = 5000) {
  const exp = getTokenExpiry(token);
  if (!exp) return true;
  return Date.now() >= exp - marginMs;
}

export function clearAdminSession() {
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  } catch { /* ignore */ }
}

const ADMIN_API_PREFIX = `${API_BASE.replace(/\/$/, '')}/admin/`;

function bearerToken(input, init) {
  const headers = init?.headers ?? (input instanceof Request ? input.headers : null);
  if (!headers) return '';
  let value = '';
  if (headers instanceof Headers) value = headers.get('Authorization') || '';
  else if (Array.isArray(headers)) value = (headers.find(([k]) => k.toLowerCase() === 'authorization') || [])[1] || '';
  else value = headers.Authorization || headers.authorization || '';
  return value.replace(/^Bearer\s+/i, '');
}

function requestUrl(input) {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input?.url || '';
}

/**
 * Wraps window.fetch so any 401 from an admin API call (except the login call itself)
 * runs onUnauthorized. Returns a function that restores the original fetch.
 */
export function installAdminUnauthorizedHandler(onUnauthorized) {
  const originalFetch = window.fetch;
  const wrapped = async (input, init) => {
    const res = await originalFetch(input, init);
    if (res.status === 401) {
      const url = requestUrl(input);
      if (url.startsWith(ADMIN_API_PREFIX) && !url.startsWith(`${ADMIN_API_PREFIX}login`)) {
        // Ignore a late 401 for an old token when the admin has already signed in again.
        const sent = bearerToken(input, init);
        const current = localStorage.getItem(ADMIN_TOKEN_KEY) || '';
        if (!sent || !current || sent === current) onUnauthorized();
      }
    }
    return res;
  };
  window.fetch = wrapped;
  return () => {
    if (window.fetch === wrapped) window.fetch = originalFetch;
  };
}
