import { Injectable } from '@nestjs/common';
import { SupabaseService } from './services/supabase/supabase.service';
import { RedisService } from './services/redis/redis.service';

@Injectable()
export class AppService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly redisService: RedisService,
  ) {}

  async getStatus() {
    let pgStatus = 'disconnected';
    let pgLatencyMs = -1;
    if (this.supabaseService.isPgConnected()) {
      try {
        const pgStart = Date.now();
        await this.supabaseService.query('SELECT 1');
        pgLatencyMs = Date.now() - pgStart;
        pgStatus = 'connected';
      } catch {
        pgStatus = 'error';
      }
    }

    let redisStatus = 'fail_open_memory';
    let redisLatencyMs = -1;
    if (this.redisService.isConnected()) {
      try {
        const redisClient = this.redisService.getClient();
        if (redisClient) {
          const rStart = Date.now();
          await redisClient.ping();
          redisLatencyMs = Date.now() - rStart;
          redisStatus = 'connected_tcp';
        }
      } catch {
        redisStatus = 'error';
      }
    }

    const isHealthy = pgStatus === 'connected';

    return {
      brand: 'DSS Textiles',
      tagline: 'Sarees, Silks and Family Clothing since generations',
      version: '1.0.0',
      status: isHealthy ? 'operational' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      services: {
        database: {
          provider: 'Supabase (PostgreSQL)',
          status: pgStatus,
          latencyMs: pgLatencyMs,
          active: this.supabaseService.hasClient(),
        },
        storage: {
          provider: 'Supabase Storage',
          bucket: 'products',
        },
        cache: {
          provider: 'Upstash Redis (TCP Socket)',
          status: redisStatus,
          latencyMs: redisLatencyMs,
        },
        cdn: {
          provider: 'Cloudflare Image Resizing CDN',
        },
        payment: {
          provider: 'Razorpay Gateway',
          currency: 'INR',
        },
        fulfillment: {
          hub: 'DSS Textiles Central Fulfillment Hub',
          freeShippingThreshold: '₹499',
          expressDispatch: true,
        },
      },
    };
  }
}
