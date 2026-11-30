import { UnauthorizedException } from '@nestjs/common';
import {
  generateOrderNumber,
  hashPassword,
  requireSecret,
  safeEqual,
  signJwt,
  verifyJwt,
  verifyPasswordHash,
} from './security.util';
import { AdminAuthGuard } from '../../modules/admin/admin-auth.guard';
import { RateLimiterMiddleware } from '../middleware/rate-limiter.middleware';
import { RazorpayService } from '../../services/razorpay/razorpay.service';

const SECRET = 'a'.repeat(64);

describe('security utilities', () => {
  it('signs and verifies JWTs, rejecting tampering, expiry and other algorithms', () => {
    const token = signJwt({ sub: '1', email: 'a@b.c', role: 'super_admin', exp: Date.now() + 60000 }, SECRET);
    expect(verifyJwt(token, SECRET)?.email).toBe('a@b.c');
    expect(verifyJwt(token, 'b'.repeat(64))).toBeNull();

    const [h, , sig] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ email: 'x', role: 'super_admin', exp: Date.now() + 60000 })).toString('base64url');
    expect(verifyJwt(`${h}.${forgedBody}.${sig}`, SECRET)).toBeNull();

    expect(verifyJwt(signJwt({ email: 'a', exp: Date.now() - 1 }, SECRET), SECRET)).toBeNull();
    expect(verifyJwt(signJwt({ email: 'a' }, SECRET), SECRET)).toBeNull(); // no exp

    const noneHeader = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
    const body = Buffer.from(JSON.stringify({ email: 'a', exp: Date.now() + 60000 })).toString('base64url');
    expect(verifyJwt(`${noneHeader}.${body}.`, SECRET)).toBeNull();
  });

  it('hashes passwords with per-user salts and verifies old admin hashes', () => {
    const h1 = hashPassword('correct horse');
    const h2 = hashPassword('correct horse');
    expect(h1).not.toEqual(h2);
    expect(verifyPasswordHash('correct horse', h1)).toBe(true);
    expect(verifyPasswordHash('wrong', h1)).toBe(false);
    expect(verifyPasswordHash('x', '')).toBe(false);
  });

  it('compares strings safely', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual(undefined, 'a')).toBe(false);
  });

  it('generates unguessable order numbers', () => {
    const seen = new Set(Array.from({ length: 2000 }, () => generateOrderNumber()));
    expect(seen.size).toBe(2000);
    for (const n of seen) expect(n).toMatch(/^DSS-[A-Z2-9]{10}$/);
  });

  it('refuses missing or known example secrets in production', () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() => requireSecret('X', undefined)).toThrow();
      expect(() => requireSecret('X', 'dss_textiles_super_secret_jwt_key_2026')).toThrow();
      expect(() => requireSecret('X', 'short')).toThrow();
      expect(requireSecret('X', SECRET)).toBe(SECRET);
    } finally {
      process.env.NODE_ENV = prev;
    }
    // Development: falls back to a random secret, never the old hardcoded value.
    const dev = requireSecret('DEV_ONLY_TEST', undefined);
    expect(dev).toHaveLength(96);
  });
});

describe('AdminAuthGuard', () => {
  const config = { get: (k: string) => (k === 'ADMIN_JWT_SECRET' ? SECRET : undefined) } as any;
  const ctx = (authorization?: string) => {
    const req: any = { headers: { authorization } };
    return { req, context: { switchToHttp: () => ({ getRequest: () => req }) } as any };
  };

  it('accepts a valid token and applies the database role and active flag', async () => {
    const db = {
      isPgConnected: () => true,
      query: jest.fn().mockResolvedValue({ rows: [{ id: 'db-1', role: 'support_agent', is_active: true }] }),
    } as any;
    const guard = new AdminAuthGuard(config, db);
    const token = signJwt({ sub: 'x', email: 'ops@db.in', role: 'super_admin', exp: Date.now() + 60000 }, SECRET);
    const { req, context } = ctx(`Bearer ${token}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.admin).toEqual({ id: 'db-1', email: 'ops@db.in', role: 'support_agent' });
  });

  it('rejects deactivated admins, legacy tokens and forged tokens', async () => {
    const db = {
      isPgConnected: () => true,
      query: jest.fn().mockResolvedValue({ rows: [{ id: 'db-1', role: 'super_admin', is_active: false }] }),
    } as any;
    const guard = new AdminAuthGuard(config, db);
    const token = signJwt({ email: 'ops@db.in', role: 'super_admin', exp: Date.now() + 60000 }, SECRET);
    await expect(guard.canActivate(ctx(`Bearer ${token}`).context)).rejects.toBeInstanceOf(UnauthorizedException);

    const legacy = 'db_admin_tok_' + Buffer.from(`a@b.c::${SECRET}`).toString('base64');
    await expect(guard.canActivate(ctx(`Bearer ${legacy}`).context)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(guard.canActivate(ctx(`Bearer admin-session-${SECRET}`).context)).rejects.toBeInstanceOf(UnauthorizedException);

    const forged = signJwt({ email: 'a@b.c', role: 'super_admin', exp: Date.now() + 60000 }, 'dss_textiles_super_secret_jwt_key_2026');
    await expect(guard.canActivate(ctx(`Bearer ${forged}`).context)).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('RazorpayService', () => {
  it('only accepts development mock signatures for mock orders, and never in production', () => {
    const svc = new RazorpayService({ get: () => '' } as any);
    expect(svc.verifySignature('order_real123', 'pay_1', 'anything')).toBe(false);
    expect(svc.verifySignature('order_mock_abc', 'pay_1', 'sig')).toBe(true);

    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() => new RazorpayService({ get: () => '' } as any)).toThrow();
      expect(svc.verifySignature('order_mock_abc', 'pay_1', 'sig')).toBe(false);
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it('rejects webhooks without the raw body', () => {
    const svc = new RazorpayService({ get: (k: string) => (k === 'RAZORPAY_WEBHOOK_SECRET' ? 'whsec' : '') } as any);
    expect(svc.verifyWebhookSignature({ event: 'payment.captured' }, 'sig')).toBe(false);
  });
});

describe('RateLimiterMiddleware', () => {
  const run = async (originalUrl: string, method = 'POST', headers: any = {}) => {
    const redis = { rateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 1, reset: 60 }) } as any;
    const mw = new RateLimiterMiddleware(redis);
    const res: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
    await mw.use({ originalUrl, method, headers, ip: '1.2.3.4', body: {} } as any, res, jest.fn());
    return redis.rateLimit.mock.calls[0];
  };

  it('uses the auth tier for login even with a query string trick', async () => {
    const [key, limit] = await run('/api/v1/admin/login?x=/health');
    expect(key).toBe('rl:auth:1.2.3.4');
    expect(limit).toBe(10);
  });

  it('puts customer login and order tracking in strict tiers', async () => {
    expect((await run('/api/v1/customer/auth/login'))[0]).toBe('rl:auth:1.2.3.4');
    expect((await run('/api/v1/orders/track-lookup'))[0]).toBe('rl:sensitive:1.2.3.4');
  });

  it('ignores a spoofed X-Forwarded-For header and short bypass secrets', async () => {
    process.env.INTERNAL_API_SECRET = 'short';
    const [key] = await run('/api/v1/catalog/products', 'GET', {
      'x-forwarded-for': '9.9.9.9',
      'x-bypass-rate-limit': 'short',
    });
    expect(key).toBe('rl:catalog:1.2.3.4');
    delete process.env.INTERNAL_API_SECRET;
  });
});
