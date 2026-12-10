import { Injectable, NestMiddleware, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { RedisService } from '../../services/redis/redis.service';
import { clientIp, safeEqual } from '../security/security.util';

interface RateTier {
  name: string;
  limit: number;
  windowSeconds: number;
}

/** Per-account login limit, independent of IP, to slow credential stuffing from many IPs. */
const ACCOUNT_LOGIN_TIER: RateTier = { name: 'auth-account', limit: 10, windowSeconds: 15 * 60 };

@Injectable()
export class RateLimiterMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RateLimiterMiddleware.name);

  constructor(private readonly redisService: RedisService) {}

  private resolveTier(method: string, path: string): RateTier {
    // Payment provider callbacks: generous, but still bounded.
    if (path.endsWith('/orders/webhook') || path.endsWith('/payments/webhook')) {
      return { name: 'webhook', limit: 600, windowSeconds: 60 };
    }

    if (path.endsWith('/health') || path === '/api/v1' || path === '/api/v1/') {
      return { name: 'health', limit: 120, windowSeconds: 60 };
    }

    // Login and registration
    if (path.endsWith('/admin/login') || path.includes('/customer/auth/')) {
      return { name: 'auth', limit: 10, windowSeconds: 60 };
    }

    // Endpoints that can be used to probe orders or spam content
    if (
      method === 'POST' &&
      (path.endsWith('/orders/track-lookup') ||
        path.endsWith('/orders/verify') ||
        path.endsWith('/payments/verify') ||
        path.endsWith('/customer/reviews'))
    ) {
      return { name: 'sensitive', limit: 20, windowSeconds: 60 };
    }

    // Storefront analytics beacons (page views, add-to-cart). Enough for normal browsing,
    // tight enough that one IP can't flood the counts.
    if (method === 'POST' && (path.endsWith('/analytics/visit') || path.endsWith('/analytics/cart-add'))) {
      return { name: 'analytics', limit: 60, windowSeconds: 60 };
    }

    // Placing orders
    if ((method === 'POST' || method === 'PUT') && (path.endsWith('/orders') || path.includes('/cart/checkout'))) {
      return { name: 'checkout', limit: 20, windowSeconds: 60 };
    }

    // Single order lookups
    if (method === 'GET' && /\/orders\/[^/]+$/.test(path)) {
      return { name: 'sensitive', limit: 20, windowSeconds: 60 };
    }

    // Catalog search and discovery browsing
    if (path.includes('/catalog') || path.includes('/cms')) {
      return { name: 'catalog', limit: 150, windowSeconds: 60 };
    }

    return { name: 'general', limit: 200, windowSeconds: 60 };
  }

  private async hit(key: string, tier: RateTier) {
    return this.redisService.rateLimit(key, tier.limit, tier.windowSeconds);
  }

  private reject(res: Response, tier: RateTier, reset: number) {
    res.setHeader('Retry-After', reset.toString());
    return res.status(HttpStatus.TOO_MANY_REQUESTS).json({
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      error: 'Too Many Requests',
      message: `Too many requests. Please retry in ${reset} seconds.`,
      retryAfter: reset,
    });
  }

  async use(req: Request, res: Response, next: NextFunction) {
    // Internal workers may bypass the limiter with a strong shared secret (32+ characters).
    const internalSecret = process.env.INTERNAL_API_SECRET || '';
    const incomingSecret = req.headers['x-bypass-rate-limit'];
    if (
      internalSecret.length >= 32 &&
      typeof incomingSecret === 'string' &&
      safeEqual(incomingSecret, internalSecret)
    ) {
      return next();
    }

    // req.ip honours the `trust proxy` setting from main.ts, so clients can't spoof it
    // with their own X-Forwarded-For header.
    const ip = clientIp(req);

    // Match on the path only. The query string is ignored so `?x=/health` can't change the tier.
    const path = (req.originalUrl || req.url || '/').split('?')[0].toLowerCase().replace(/\/+$/, '') || '/';
    const tier = this.resolveTier(req.method, path);

    try {
      const result = await this.hit(`rl:${tier.name}:${ip}`, tier);

      res.setHeader('X-RateLimit-Limit', tier.limit.toString());
      res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
      res.setHeader('X-RateLimit-Reset', result.reset.toString());

      if (!result.allowed) {
        return this.reject(res, tier, result.reset);
      }

      if (tier.name === 'auth' && req.method === 'POST') {
        const email = String((req.body as any)?.email || '').trim().toLowerCase();
        if (email) {
          const acct = await this.hit(`rl:${ACCOUNT_LOGIN_TIER.name}:${email}`, ACCOUNT_LOGIN_TIER);
          if (!acct.allowed) {
            return this.reject(res, ACCOUNT_LOGIN_TIER, acct.reset);
          }
        }
      }

      next();
    } catch (err) {
      // RedisService already falls back to an in-memory counter, so reaching here is unexpected.
      // Fail open for browsing, closed for login so brute force can't ride on an outage.
      this.logger.warn(`Rate limiter error on ${tier.name}: ${err?.message}`);
      if (tier.name === 'auth') {
        return this.reject(res, tier, 30);
      }
      next();
    }
  }
}
