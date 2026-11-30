import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import compression from 'compression';
import { AppModule } from './app.module';
import { mountLocalUploads } from './common/uploads/local-uploads';

async function bootstrap() {
  const logger = new Logger('DSSTextilesBackend');
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Express settings: hide the framework header and trust exactly the configured number of
  // reverse proxies (Render = 1) so req.ip is the real client and X-Forwarded-For can't be spoofed.
  const httpAdapter = app.getHttpAdapter();
  if (typeof httpAdapter.getInstance === 'function') {
    const expressInstance = httpAdapter.getInstance();
    if (typeof expressInstance.disable === 'function') {
      expressInstance.disable('x-powered-by');
    }
    if (typeof expressInstance.set === 'function') {
      const hops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
      expressInstance.set('trust proxy', Number.isFinite(hops) && hops >= 0 ? hops : 1);
    }
  }

  // gzip/deflate JSON responses. Catalog payloads (100 products with variants/images)
  // shrink ~5-8x, which matters far more on mobile networks than server time.
  app.use(compression({ threshold: 1024 }));

  // Images uploaded while Supabase Storage is not configured (local development).
  mountLocalUploads(app);

  // Set global API prefix
  app.setGlobalPrefix('api/v1');

  // Strict CORS: exact origins only. Add preview or extra domains through CORS_ORIGINS.
  const isProd = (process.env.NODE_ENV || '').toLowerCase() === 'production';
  const configuredOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const allowedOrigins = new Set([
    'https://dsstextiles.store',
    'https://www.dsstextiles.store',
    'https://admin.dsstextiles.store',
    ...configuredOrigins,
  ]);

  const isLocalDevOrigin = (origin: string): boolean => {
    try {
      const { protocol, hostname } = new URL(origin);
      return protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1');
    } catch {
      return false;
    }
  };

  app.enableCors({
    origin: (origin, callback) => {
      // Requests without an Origin header (curl, server-to-server, Razorpay webhooks) are not
      // browser cross-origin requests; CORS does not apply to them.
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin) || (!isProd && isLocalDevOrigin(origin))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset', 'Retry-After'],
  });

  // Global input validation and transformation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const port = process.env.PORT || 5000;
  await app.listen(port, '0.0.0.0');

  logger.log(`🚀 DSS Textiles NestJS API running on: http://localhost:${port}/api/v1`);
  logger.log(`🛡️ Application Security & Rate Limiting active`);
  logger.log(`📦 Health & status check: http://localhost:${port}/api/v1/health`);
  logger.log(`🏷️ Catalog endpoints: http://localhost:${port}/api/v1/catalog/products`);
  logger.log(`🛒 Cart calculate: http://localhost:${port}/api/v1/cart/calculate`);
  logger.log(`💳 Orders & payments: http://localhost:${port}/api/v1/orders`);
  logger.log(`👑 Admin endpoints: http://localhost:${port}/api/v1/admin`);
}

bootstrap();
