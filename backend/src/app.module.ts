import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseModule } from './services/supabase/supabase.module';
import { RedisModule } from './services/redis/redis.module';
import { CloudflareModule } from './services/cloudflare/cloudflare.module';
import { RazorpayModule } from './services/razorpay/razorpay.module';
import { LogisticsModule } from './services/logistics/logistics.module';
import { EmailModule } from './services/email/email.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { PromotionsModule } from './modules/promotions/promotions.module';
import { CartModule } from './modules/cart/cart.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AdminModule } from './modules/admin/admin.module';
import { CmsModule } from './modules/cms/cms.module';
import { CustomerModule } from './modules/customer/customer.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { SecurityHeadersMiddleware } from './common/middleware/security-headers.middleware';
import { RateLimiterMiddleware } from './common/middleware/rate-limiter.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['backend/.env', '.env'],
    }),
    SupabaseModule,
    RedisModule,
    CloudflareModule,
    RazorpayModule,
    LogisticsModule,
    EmailModule,
    CatalogModule,
    PromotionsModule,
    CartModule,
    OrdersModule,
    AdminModule,
    CmsModule,
    CustomerModule,
    JobsModule,
    AnalyticsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(SecurityHeadersMiddleware, RateLimiterMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
