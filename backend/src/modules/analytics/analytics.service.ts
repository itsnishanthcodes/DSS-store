import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { requireSecret } from '../../common/security/security.util';
import { addDays, dateInZone, visitorHash } from './analytics.util';

export interface TrackingContext {
  ip: string;
  userAgent: string;
}

export interface DailyTraffic {
  date: string;
  visitors: number;
  newVisitors: number;
  pageViews: number;
  cartAdds: number;
  cartUnits: number;
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);
  private readonly salt: string;
  readonly timeZone: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly supabaseService: SupabaseService,
  ) {
    this.timeZone = this.configService.get<string>('ANALYTICS_TIMEZONE') || 'Asia/Kolkata';

    // Prefer a dedicated salt. If it isn't set, derive one from the admin JWT secret so a
    // missing variable never stops the server; set ANALYTICS_SALT to keep hashes stable
    // across secret rotations.
    const configured = (this.configService.get<string>('ANALYTICS_SALT') || '').trim();
    if (configured.length >= 32) {
      this.salt = configured;
    } else {
      const base = requireSecret('ADMIN_JWT_SECRET', this.configService.get<string>('ADMIN_JWT_SECRET'));
      this.salt = crypto.createHash('sha256').update(`dss-analytics-salt:${base}`).digest('hex');
      if (configured) this.logger.warn('ANALYTICS_SALT is shorter than 32 characters; using a derived salt.');
    }
  }

  private today(): string {
    return dateInZone(this.timeZone);
  }

  private hashFor(visitorId: string | undefined, ctx: TrackingContext, day: string): string {
    return visitorHash(this.salt, visitorId, { ip: ctx.ip, userAgent: ctx.userAgent, day });
  }

  /** Records one page view and marks the visitor as seen today. Never throws. */
  async recordVisit(visitorId: string | undefined, ctx: TrackingContext): Promise<void> {
    if (!this.supabaseService.isPgConnected()) return;
    const day = this.today();
    const hash = this.hashFor(visitorId, ctx, day);
    try {
      await this.supabaseService.query(
        `WITH v AS (
           INSERT INTO site_visitors (visitor_hash, first_visit_date, last_visit_date)
           VALUES ($1, $2::date, $2::date)
           ON CONFLICT (visitor_hash) DO UPDATE SET last_visit_date = EXCLUDED.last_visit_date
           RETURNING 1
         )
         INSERT INTO site_visits_daily (visit_date, visitor_hash, page_views)
         VALUES ($2::date, $1, 1)
         ON CONFLICT (visit_date, visitor_hash)
         DO UPDATE SET page_views = site_visits_daily.page_views + 1, last_seen = NOW()`,
        [hash, day],
      );
    } catch (err) {
      this.logger.warn(`Visit tracking failed: ${err?.message}`);
    }
  }

  /** Records one add-to-cart action. Never throws. */
  async recordCartAdd(
    input: { visitorId?: string; productId: string; productTitle?: string; size?: string; quantity?: number },
    ctx: TrackingContext,
  ): Promise<void> {
    if (!this.supabaseService.isPgConnected()) return;
    const day = this.today();
    const hash = this.hashFor(input.visitorId, ctx, day);
    try {
      await this.supabaseService.query(
        `INSERT INTO product_cart_events (product_id, product_title, size, quantity, visitor_hash, event_date)
         VALUES ($1, $2, $3, $4, $5, $6::date)`,
        [
          input.productId.trim().slice(0, 64),
          input.productTitle ? input.productTitle.trim().slice(0, 255) : null,
          input.size ? input.size.trim().slice(0, 30) : null,
          input.quantity && input.quantity > 0 ? Math.min(20, Math.floor(input.quantity)) : 1,
          hash,
          day,
        ],
      );
    } catch (err) {
      this.logger.warn(`Add-to-cart tracking failed: ${err?.message}`);
    }
  }

  /** Daily visitors and per-product add-to-cart counts for the last `days` days (today included). */
  async getTrafficSummary(daysInput?: number) {
    const days = Math.min(365, Math.max(1, Math.floor(Number(daysInput) || 30)));
    const to = this.today();
    const from = addDays(to, -(days - 1));

    const empty = {
      trackingAvailable: false,
      range: { from, to, days, timeZone: this.timeZone },
      totals: { visitors: 0, newVisitors: 0, pageViews: 0, cartAdds: 0, cartUnits: 0 },
      today: { date: to, visitors: 0, newVisitors: 0, pageViews: 0, cartAdds: 0, cartUnits: 0 },
      daily: [] as DailyTraffic[],
      products: [] as any[],
    };

    // Zero-filled series so days with no traffic still show up.
    const byDate = new Map<string, DailyTraffic>();
    for (let i = 0; i < days; i++) {
      const date = addDays(from, i);
      byDate.set(date, { date, visitors: 0, newVisitors: 0, pageViews: 0, cartAdds: 0, cartUnits: 0 });
    }
    empty.daily = Array.from(byDate.values());

    if (!this.supabaseService.isPgConnected()) return empty;

    try {
      const [visits, fresh, adds, uniques, products] = await Promise.all([
        this.supabaseService.query<any>(
          `SELECT to_char(visit_date, 'YYYY-MM-DD') AS date,
                  COUNT(*)::int AS visitors,
                  COALESCE(SUM(page_views), 0)::int AS page_views
             FROM site_visits_daily
            WHERE visit_date BETWEEN $1::date AND $2::date
            GROUP BY visit_date`,
          [from, to],
        ),
        this.supabaseService.query<any>(
          `SELECT to_char(first_visit_date, 'YYYY-MM-DD') AS date, COUNT(*)::int AS new_visitors
             FROM site_visitors
            WHERE first_visit_date BETWEEN $1::date AND $2::date
            GROUP BY first_visit_date`,
          [from, to],
        ),
        this.supabaseService.query<any>(
          `SELECT to_char(event_date, 'YYYY-MM-DD') AS date,
                  COUNT(*)::int AS adds,
                  COALESCE(SUM(quantity), 0)::int AS units
             FROM product_cart_events
            WHERE event_date BETWEEN $1::date AND $2::date
            GROUP BY event_date`,
          [from, to],
        ),
        this.supabaseService.query<any>(
          `SELECT COUNT(DISTINCT visitor_hash)::int AS visitors
             FROM site_visits_daily
            WHERE visit_date BETWEEN $1::date AND $2::date`,
          [from, to],
        ),
        this.supabaseService.query<any>(
          `SELECT e.product_id,
                  COALESCE(MAX(p.title), MAX(e.product_title), 'Unknown product') AS title,
                  COUNT(*)::int AS adds,
                  COALESCE(SUM(e.quantity), 0)::int AS units,
                  COUNT(DISTINCT e.visitor_hash)::int AS shoppers,
                  MAX(e.created_at) AS last_added_at
             FROM product_cart_events e
             LEFT JOIN products p ON p.id::text = e.product_id
            WHERE e.event_date BETWEEN $1::date AND $2::date
            GROUP BY e.product_id
            ORDER BY adds DESC, units DESC
            LIMIT 100`,
          [from, to],
        ),
      ]);

      for (const r of visits.rows) {
        const d = byDate.get(r.date);
        if (d) {
          d.visitors = r.visitors;
          d.pageViews = r.page_views;
        }
      }
      for (const r of fresh.rows) {
        const d = byDate.get(r.date);
        if (d) d.newVisitors = r.new_visitors;
      }
      for (const r of adds.rows) {
        const d = byDate.get(r.date);
        if (d) {
          d.cartAdds = r.adds;
          d.cartUnits = r.units;
        }
      }

      const daily = Array.from(byDate.values());
      const sum = (k: keyof DailyTraffic) => daily.reduce((acc, d) => acc + (d[k] as number), 0);

      return {
        trackingAvailable: true,
        range: { from, to, days, timeZone: this.timeZone },
        totals: {
          visitors: uniques.rows[0]?.visitors ?? 0,
          newVisitors: sum('newVisitors'),
          pageViews: sum('pageViews'),
          cartAdds: sum('cartAdds'),
          cartUnits: sum('cartUnits'),
        },
        today: byDate.get(to),
        daily,
        products: products.rows.map((r) => ({
          productId: r.product_id,
          title: r.title,
          adds: r.adds,
          units: r.units,
          shoppers: r.shoppers,
          lastAddedAt: r.last_added_at,
        })),
      };
    } catch (err) {
      // Most likely the 014 migration hasn't been run yet.
      this.logger.warn(`Traffic summary failed: ${err?.message}`);
      return empty;
    }
  }
}
