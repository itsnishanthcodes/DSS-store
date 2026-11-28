import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // 1. Prevent MIME-sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // 2. Clickjacking protection
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');

    // 3. Cross-Site Scripting (XSS) filter
    res.setHeader('X-XSS-Protection', '1; mode=block');

    // 4. Enforce HTTPS via Strict-Transport-Security
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

    // 5. Referrer policy
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    // 6. Restrict unnecessary browser features & APIs
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // 7. Strip technology signature headers
    res.removeHeader('X-Powered-By');

    next();
  }
}
