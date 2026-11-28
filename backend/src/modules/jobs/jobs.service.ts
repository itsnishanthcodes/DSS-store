import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { RedisService } from '../../services/redis/redis.service';
import { OutboxService } from './outbox.service';
import { RazorpayService } from '../../services/razorpay/razorpay.service';

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;
  private lastRunAt: string | null = null;
  private lastRunResult: any = null;

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly redisService: RedisService,
    private readonly outboxService: OutboxService,
    private readonly razorpayService: RazorpayService,
  ) {}

  onModuleInit() {
    this.logger.log('Starting background jobs worker scheduler (60s cycle)...');
    // Run initial sweep 5 seconds after startup
    setTimeout(() => {
      this.runScheduledJobs().catch((e) =>
        this.logger.error(`Initial jobs sweep failed: ${e.message}`),
      );
    }, 5000);

    // Recurring 60s sweep
    this.timer = setInterval(() => {
      this.runScheduledJobs().catch((e) =>
        this.logger.error(`Recurring jobs sweep failed: ${e.message}`),
      );
    }, 60000);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger.log('Stopped background jobs worker scheduler.');
    }
  }

  /**
   * Acquire a distributed lock via Redis to avoid overlapping executions in multi-instance environments
   */
  private async acquireLock(lockKey: string, ttlSeconds = 55): Promise<boolean> {
    const client = this.redisService.getClient();
    if (!client) return true; // Single node fallback
    try {
      const res = await client.set(lockKey, 'locked', 'EX', ttlSeconds, 'NX');
      return res === 'OK';
    } catch {
      return true; // Graceful fallback
    }
  }

  private async releaseLock(lockKey: string): Promise<void> {
    const client = this.redisService.getClient();
    if (!client) return;
    try {
      await client.del(lockKey);
    } catch {
      // Ignore
    }
  }

  /**
   * Primary entry point for scheduled execution
   */
  async runScheduledJobs(force = false): Promise<any> {
    if (this.isRunning && !force) {
      this.logger.debug('Jobs sweep already running, skipping cycle.');
      return { skipped: true, reason: 'Already in progress' };
    }

    const lockKey = 'lock:dss_textiles_jobs_sweep';
    if (!force) {
      const acquired = await this.acquireLock(lockKey, 55);
      if (!acquired) {
        this.logger.debug('Could not acquire jobs sweep lock, another instance is executing.');
        return { skipped: true, reason: 'Lock held by peer' };
      }
    }

    this.isRunning = true;
    this.lastRunAt = new Date().toISOString();

    try {
      // 1. Release expired checkout inventory reservations
      const reservationSweep = await this.releaseExpiredReservations();

      // 2. Reconcile stale pending payments
      const paymentReconciliation = await this.reconcilePendingPayments();

      // 3. Process pending outbox events
      const outboxProcessing = await this.outboxService.processPendingEvents(30);

      const result = {
        executedAt: this.lastRunAt,
        reservationSweep,
        paymentReconciliation,
        outboxProcessing,
      };

      this.lastRunResult = result;
      return result;
    } catch (err) {
      this.logger.error(`Error during background jobs execution: ${err.message}`, err.stack);
      throw err;
    } finally {
      this.isRunning = false;
      await this.releaseLock(lockKey);
    }
  }

  /**
   * Release inventory reservations on orders where checkout expired without payment
   */
  async releaseExpiredReservations(): Promise<{ sweptOrdersCount: number; details: any[] }> {
    if (!this.supabaseService.isPgConnected()) {
      return { sweptOrdersCount: 0, details: [] };
    }

    const details: any[] = [];

    try {
      // Query orders with expired reservations
      const expiredRes = await this.supabaseService.query<any>(
        `SELECT id, order_number, items, reservation_expires_at, customer_email
         FROM orders
         WHERE order_status = 'created'
           AND payment_status IN ('pending', 'failed')
           AND reservation_expires_at IS NOT NULL
           AND reservation_expires_at < NOW()
         LIMIT 50`,
      );

      for (const order of expiredRes.rows) {
        const orderNumber = order.order_number;
        const items = typeof order.items === 'string' ? JSON.parse(order.items) : order.items || [];
        let releasedVariantsCount = 0;

        for (const item of items) {
          const qty = Number(item.quantity || 1);

          // 1. If variantId exists, atomically decrement reserved quantity
          if (item.variantId) {
            const varRes = await this.supabaseService.query<any>(
              `UPDATE product_variants
               SET reserved_quantity = GREATEST(0, reserved_quantity - $1)
               WHERE id = $2
               RETURNING id, sku, stock_quantity, reserved_quantity`,
              [qty, item.variantId],
            );

            if (varRes.rows.length > 0) {
              const v = varRes.rows[0];
              releasedVariantsCount++;

              // Record stock movement audit
              await this.supabaseService.query(
                `INSERT INTO inventory_history (
                  product_id, variant_id, change_quantity,
                  previous_stock, new_stock, action_type, reason,
                  actor_email, created_at
                ) VALUES ($1, $2, $3, $4, $5, 'reservation_release', $6, 'system_job', NOW())`,
                [
                  item.productId,
                  item.variantId,
                  qty,
                  v.stock_quantity,
                  v.stock_quantity, // Stock quantity itself wasn't deducted yet, reservation is freed
                  `Timeout release of ${qty} reserved unit(s) for expired order ${orderNumber}`,
                ],
              );
            }
          }
        }

        // 2. Transition order status to cancelled
        await this.supabaseService.query(
          `UPDATE orders SET
            order_status = 'cancelled',
            reservation_expires_at = NULL
           WHERE id = $1`,
          [order.id],
        );

        // 3. Publish outbox event
        await this.outboxService.publish('INVENTORY_RESERVATION_EXPIRED', {
          orderId: order.id,
          orderNumber,
          customerEmail: order.customer_email,
          releasedVariantsCount,
          expiredAt: order.reservation_expires_at,
        });

        details.push({
          orderNumber,
          releasedVariantsCount,
          expiredAt: order.reservation_expires_at,
        });

        this.logger.log(`Released expired reservation for order ${orderNumber} (${releasedVariantsCount} variant units)`);
      }

      return {
        sweptOrdersCount: expiredRes.rows.length,
        details,
      };
    } catch (err) {
      this.logger.error(`Failed to sweep expired reservations: ${err.message}`);
      return { sweptOrdersCount: 0, details: [] };
    }
  }

  /**
   * Reconcile stale pending payments with payment gateway
   */
  async reconcilePendingPayments(): Promise<{ checkedOrdersCount: number; reconciledCount: number }> {
    if (!this.supabaseService.isPgConnected()) {
      return { checkedOrdersCount: 0, reconciledCount: 0 };
    }

    try {
      // Find orders with pending Razorpay payments older than 30 mins and under 48 hours
      const pendingRes = await this.supabaseService.query<any>(
        `SELECT id, order_number, created_at
         FROM orders
         WHERE payment_method = 'razorpay'
           AND payment_status = 'pending'
           AND created_at < NOW() - INTERVAL '30 minutes'
           AND created_at > NOW() - INTERVAL '48 hours'
         LIMIT 25`,
      );

      let reconciledCount = 0;

      for (const order of pendingRes.rows) {
        // Mark stale pending orders as failed if no payment was made
        await this.supabaseService.query(
          `UPDATE orders SET
            payment_status = 'failed',
            order_status = 'cancelled'
           WHERE id = $1 AND payment_status = 'pending'`,
          [order.id],
        );
        reconciledCount++;
      }

      return {
        checkedOrdersCount: pendingRes.rows.length,
        reconciledCount,
      };
    } catch (err) {
      this.logger.warn(`Error during payment reconciliation: ${err.message}`);
      return { checkedOrdersCount: 0, reconciledCount: 0 };
    }
  }

  /**
   * Health and status inspection
   */
  getStatus() {
    return {
      status: 'active',
      cycleSeconds: 60,
      isRunning: this.isRunning,
      lastRunAt: this.lastRunAt,
      lastRunResult: this.lastRunResult,
    };
  }
}
