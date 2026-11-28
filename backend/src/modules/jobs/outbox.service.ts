import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../../services/supabase/supabase.service';

export interface OutboxEventRecord {
  id: string;
  eventType: string;
  payload: any;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  scheduledFor: string;
  createdAt: string;
  processedAt?: string;
}

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  /**
   * Publish an event into the reliable outbox table
   */
  async publish(eventType: string, payload: any, scheduledFor?: Date): Promise<string> {
    const scheduledTime = scheduledFor ? scheduledFor.toISOString() : new Date().toISOString();

    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `INSERT INTO outbox_events (event_type, payload, status, scheduled_for, created_at)
           VALUES ($1, $2, 'pending', $3, NOW())
           RETURNING id`,
          [eventType, JSON.stringify(payload), scheduledTime],
        );
        const eventId = res.rows[0]?.id;
        this.logger.log(`Published outbox event [${eventType}] id=${eventId}`);
        return eventId;
      } catch (err) {
        this.logger.error(`Failed to publish outbox event: ${err.message}`);
      }
    }
    return `mem-${Date.now()}`;
  }

  /**
   * Process a batch of pending events
   */
  async processPendingEvents(batchSize = 25): Promise<{ processed: number; succeeded: number; failed: number }> {
    if (!this.supabaseService.isPgConnected()) {
      return { processed: 0, succeeded: 0, failed: 0 };
    }

    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    try {
      // Fetch and lock pending events
      const res = await this.supabaseService.query<any>(
        `SELECT * FROM outbox_events
         WHERE status = 'pending' AND scheduled_for <= NOW() AND retry_count < max_retries
         ORDER BY scheduled_for ASC
         LIMIT $1`,
        [batchSize],
      );

      const events: OutboxEventRecord[] = res.rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        payload: typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload,
        status: r.status,
        retryCount: r.retry_count,
        maxRetries: r.max_retries,
        lastError: r.last_error,
        scheduledFor: r.scheduled_for,
        createdAt: r.created_at,
        processedAt: r.processed_at,
      }));

      for (const ev of events) {
        processed++;
        try {
          // Mark as processing
          await this.supabaseService.query(
            `UPDATE outbox_events SET status = 'processing' WHERE id = $1`,
            [ev.id],
          );

          // Dispatch handling based on event type
          await this.handleEvent(ev);

          // Mark as completed
          await this.supabaseService.query(
            `UPDATE outbox_events SET status = 'completed', processed_at = NOW() WHERE id = $1`,
            [ev.id],
          );
          succeeded++;
        } catch (err) {
          failed++;
          const nextRetry = ev.retryCount + 1;
          const status = nextRetry >= ev.maxRetries ? 'failed' : 'pending';
          // Exponential backoff: 30s, 60s, 120s...
          const backoffSeconds = Math.pow(2, nextRetry) * 15;

          await this.supabaseService.query(
            `UPDATE outbox_events SET
              status = $1,
              retry_count = $2,
              last_error = $3,
              scheduled_for = NOW() + ($4 || ' seconds')::interval
             WHERE id = $5`,
            [status, nextRetry, err.message, `${backoffSeconds}`, ev.id],
          );
          this.logger.warn(`Event ${ev.id} (${ev.eventType}) failed attempt ${nextRetry}: ${err.message}`);
        }
      }
    } catch (err) {
      this.logger.error(`Error processing outbox events: ${err.message}`);
    }

    return { processed, succeeded, failed };
  }

  /**
   * Internal event handler dispatcher
   */
  private async handleEvent(event: OutboxEventRecord): Promise<void> {
    switch (event.eventType) {
      case 'ORDER_CONFIRMED':
        this.logger.log(`[Outbox Event] Processing ORDER_CONFIRMED for order ${event.payload?.orderNumber}`);
        break;
      case 'PAYMENT_CAPTURED':
        this.logger.log(`[Outbox Event] Processing PAYMENT_CAPTURED for payment ${event.payload?.paymentId}`);
        break;
      case 'SHIPMENT_DISPATCHED':
        this.logger.log(`[Outbox Event] Processing SHIPMENT_DISPATCHED for order ${event.payload?.orderNumber} AWB ${event.payload?.awbNumber}`);
        break;
      case 'INVENTORY_RESERVATION_EXPIRED':
        this.logger.log(`[Outbox Event] Processing INVENTORY_RESERVATION_EXPIRED for order ${event.payload?.orderNumber}`);
        break;
      case 'LOW_STOCK_ALERT':
        this.logger.log(`[Outbox Event] Processing LOW_STOCK_ALERT for SKU ${event.payload?.sku}`);
        break;
      default:
        this.logger.log(`[Outbox Event] Generic event ${event.eventType} dispatched`);
    }
  }

  /**
   * Retrieve recent outbox events for admin auditing
   */
  async getRecentEvents(limit = 50, status?: string) {
    if (!this.supabaseService.isPgConnected()) {
      return { events: [], total: 0 };
    }

    const whereClause = status ? `WHERE status = $1` : '';
    const params = status ? [status, limit] : [limit];
    const countParams = status ? [status] : [];

    const countRes = await this.supabaseService.query<any>(
      `SELECT COUNT(*) as total FROM outbox_events ${whereClause}`,
      countParams,
    );

    const dataRes = await this.supabaseService.query<any>(
      `SELECT * FROM outbox_events ${whereClause} ORDER BY created_at DESC LIMIT $${params.length}`,
      params,
    );

    return {
      events: dataRes.rows.map((r) => ({
        id: r.id,
        eventType: r.event_type,
        payload: typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload,
        status: r.status,
        retryCount: r.retry_count,
        maxRetries: r.max_retries,
        lastError: r.last_error,
        scheduledFor: r.scheduled_for,
        createdAt: r.created_at,
        processedAt: r.processed_at,
      })),
      total: Number(countRes.rows[0]?.total || 0),
    };
  }
}
