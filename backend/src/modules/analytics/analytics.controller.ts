import { Body, Controller, Get, HttpCode, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AnalyticsService, TrackingContext } from './analytics.service';
import { TrackCartAddDto, TrackVisitDto } from './dto/analytics.dto';
import { hasOptedOut, isLikelyBot } from './analytics.util';
import { clientIp } from '../../common/security/security.util';
import { AdminAuthGuard } from '../admin/admin-auth.guard';

/** Returns null when this request should not be tracked (bot, Do Not Track, GPC). */
function trackingContext(req: any): TrackingContext | null {
  const userAgent = String(req.headers?.['user-agent'] || '').slice(0, 512);
  if (isLikelyBot(userAgent) || hasOptedOut(req.headers || {})) return null;
  return { ip: clientIp(req), userAgent };
}

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /** Storefront page view beacon. Always 204 so tracking can never break the page. */
  @Post('visit')
  @HttpCode(204)
  async visit(@Body() dto: TrackVisitDto, @Req() req: any): Promise<void> {
    const ctx = trackingContext(req);
    if (ctx) await this.analyticsService.recordVisit(dto.visitorId, ctx);
  }

  /** Storefront add-to-cart beacon. Always 204. */
  @Post('cart-add')
  @HttpCode(204)
  async cartAdd(@Body() dto: TrackCartAddDto, @Req() req: any): Promise<void> {
    const ctx = trackingContext(req);
    if (ctx) await this.analyticsService.recordCartAdd(dto, ctx);
  }
}

@Controller('admin')
export class AdminTrafficController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @UseGuards(AdminAuthGuard)
  @Get('traffic')
  async traffic(@Query('days') days?: string) {
    return this.analyticsService.getTrafficSummary(Number(days));
  }
}
