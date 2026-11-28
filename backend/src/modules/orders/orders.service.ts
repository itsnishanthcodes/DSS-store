import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { generateOrderNumber } from '../../common/security/security.util';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { TrackLookupDto } from './dto/track-lookup.dto';
import { RazorpayService } from '../../services/razorpay/razorpay.service';
import { LogisticsService } from '../../services/logistics/logistics.service';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { CartService } from '../cart/cart.service';
import { EmailService } from '../../services/email/email.service';
import { CatalogService } from '../catalog/catalog.service';
import { PromotionsService } from '../promotions/promotions.service';

export interface OrderRecord {
  orderNumber: string;
  items: any[];
  shippingAddress: any;
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'cod_pending' | 'refunded' | 'partially_refunded';
  orderStatus: 'created' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
  refundedAmount?: number;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  courier?: 'Shiprocket' | 'Delhivery';
  awbNumber?: string;
  trackingUrl?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly ordersStore = new Map<string, OrderRecord>();

  constructor(
    private readonly razorpayService: RazorpayService,
    private readonly logisticsService: LogisticsService,
    private readonly supabaseService: SupabaseService,
    private readonly cartService: CartService,
    private readonly emailService: EmailService,
    private readonly catalogService: CatalogService,
    private readonly promotionsService: PromotionsService,
  ) {
    this.seedInitialOrders();
  }

  private seedInitialOrders() {
    // Clean initial store: No dummy seed orders. Only real orders placed by customers or loaded from DB.
  }

  /** Maps an `orders` table row to an OrderRecord. */
  private mapOrderRow(r: any): OrderRecord {
    return {
      orderNumber: r.order_number,
      items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
      shippingAddress:
        typeof r.shipping_address === 'string' ? JSON.parse(r.shipping_address) : r.shipping_address,
      subtotal: Number(r.subtotal),
      discount: Number(r.discount || 0),
      shippingFee: Number(r.shipping_fee || 0),
      totalAmount: Number(r.total_amount),
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      orderStatus: r.order_status,
      refundedAmount: Number(r.refunded_amount || 0),
      razorpayOrderId: r.razorpay_order_id,
      razorpayPaymentId: r.razorpay_payment_id || r.payment_id,
      courier: r.courier,
      awbNumber: r.awb_number,
      trackingUrl: r.tracking_url,
      dispatchedAt: r.dispatched_at,
      deliveredAt: r.delivered_at,
      createdAt: r.created_at,
    };
  }

  /** Loads an order by exact order number: memory first, then PostgreSQL (survives restarts). */
  private async loadOrder(orderNumber: string): Promise<OrderRecord | undefined> {
    const cached = this.ordersStore.get(orderNumber);
    if (cached) return cached;
    if (!this.supabaseService.isPgConnected()) return undefined;
    try {
      const res = await this.supabaseService.query<any>(
        `SELECT * FROM orders WHERE order_number = $1 LIMIT 1`,
        [orderNumber],
      );
      if (!res.rows[0]) return undefined;
      const order = this.mapOrderRow(res.rows[0]);
      this.ordersStore.set(order.orderNumber, order);
      return order;
    } catch (err) {
      this.logger.warn(`Order lookup failed: ${err.message}`);
      return undefined;
    }
  }

  /* =========================================================================
     API MASKING UTILITIES (PII Protection for Public Endpoints)
  ========================================================================= */

  maskPhone(phone?: string): string {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      return `${last10.slice(0, 2)}*****${last10.slice(-3)}`;
    }
    return phone.slice(0, 2) + '***' + phone.slice(-2);
  }

  maskEmail(email?: string): string {
    if (!email || !email.includes('@')) return '';
    const [local, domain] = email.split('@');
    if (local.length <= 2) return `${local[0]}***@${domain}`;
    return `${local[0]}***${local[local.length - 1]}@${domain}`;
  }

  maskName(name?: string): string {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].length > 2 ? `${parts[0].slice(0, 2)}***` : parts[0];
    }
    return `${parts[0]} ${parts[parts.length - 1][0]}.`;
  }

  maskAddress(addr: any): any {
    if (!addr) return {};
    return {
      fullName: this.maskName(addr.fullName),
      phone: this.maskPhone(addr.phone),
      email: this.maskEmail(addr.email),
      street: addr.street ? `${String(addr.street).slice(0, 4)}*** (Masked)` : '***',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
    };
  }

  maskOrder(order: OrderRecord) {
    return {
      orderNumber: order.orderNumber,
      customerName: this.maskName(order.shippingAddress?.fullName),
      phone: this.maskPhone(order.shippingAddress?.phone),
      email: this.maskEmail(order.shippingAddress?.email),
      totalAmount: order.totalAmount,
      subtotal: order.subtotal,
      discount: order.discount,
      shippingFee: order.shippingFee,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      shippingAddress: this.maskAddress(order.shippingAddress),
      items: (order.items || []).map((i) => ({
        productId: i.productId,
        title: i.title,
        quantity: i.quantity,
        size: i.size,
        color: i.color,
        price: i.price,
        image: i.image,
      })),
      courier: order.courier,
      awbNumber: order.awbNumber,
      trackingUrl: order.trackingUrl,
      createdAt: order.createdAt,
      dispatchedAt: order.dispatchedAt,
      deliveredAt: order.deliveredAt,
    };
  }

  /**
   * Customer places order. Courier will NOT be chosen by customer; it is left for admin assignment.
   */
  async createOrder(dto: CreateOrderDto) {
    // 0. Idempotency Check: Prevent duplicate charges and multiple order creation
    if (dto.idempotencyKey && this.supabaseService.isPgConnected()) {
      try {
        const existingRes = await this.supabaseService.query<any>(
          `SELECT * FROM orders WHERE idempotency_key = $1 LIMIT 1`,
          [dto.idempotencyKey],
        );
        if (existingRes.rows.length > 0) {
          const r = existingRes.rows[0];
          this.logger.log(`Idempotent order replay matched existing order ${r.order_number}`);
          const mapped: OrderRecord = {
            orderNumber: r.order_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            shippingAddress:
              typeof r.shipping_address === 'string'
                ? JSON.parse(r.shipping_address)
                : r.shipping_address,
            subtotal: Number(r.subtotal),
            discount: Number(r.discount || 0),
            shippingFee: Number(r.shipping_fee || 0),
            totalAmount: Number(r.total_amount),
            paymentMethod: r.payment_method,
            paymentStatus: r.payment_status,
            orderStatus: r.order_status,
            refundedAmount: Number(r.refunded_amount || 0),
            razorpayOrderId: r.razorpay_order_id,
            razorpayPaymentId: r.razorpay_payment_id,
            courier: r.courier,
            awbNumber: r.awb_number,
            trackingUrl: r.tracking_url,
            createdAt: r.created_at,
          };
          return {
            orderNumber: mapped.orderNumber,
            totalAmount: mapped.totalAmount,
            paymentMethod: mapped.paymentMethod,
            orderStatus: mapped.orderStatus,
            isIdempotentReplay: true,
            razorpay:
              r.payment_method === 'razorpay'
                ? {
                    orderId: mapped.razorpayOrderId,
                    amount: Math.round(mapped.totalAmount * 100),
                    currency: 'INR',
                    keyId: this.razorpayService.getKeyId(),
                  }
                : null,
            message: 'Order already created (idempotent replay).',
          };
        }
      } catch (err) {
        this.logger.warn(`Idempotency check error: ${err.message}`);
      }
    }

    // 1. Phone & Pincode Sanitization
    const cleanPhone = dto.shippingAddress.phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      throw new BadRequestException('Please provide a valid 10-digit phone number.');
    }
    const cleanPincode = dto.shippingAddress.pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleanPincode)) {
      throw new BadRequestException('Please provide a valid 6-digit Indian postal pincode.');
    }

    // 2. Stock availability verification before order placement
    for (const item of dto.items) {
      const hasStock = this.catalogService.checkStockAvailable(
        item.productId,
        item.quantity,
        item.size,
      );
      if (!hasStock) {
        throw new BadRequestException(
          `Item "${item.title}" (${item.size || 'Standard'}) is out of stock or requested quantity (${item.quantity}) exceeds available inventory.`,
        );
      }
    }

    const calc = await this.cartService.calculateCart({
      items: dto.items,
      couponCode: dto.couponCode,
      pincode: cleanPincode,
      paymentMethod: dto.paymentMethod,
      customerEmail: dto.shippingAddress.email,
      customerPhone: cleanPhone,
    });

    const orderNumber = generateOrderNumber();

    const order: OrderRecord = {
      orderNumber,
      items: dto.items,
      shippingAddress: {
        ...dto.shippingAddress,
        phone: cleanPhone,
        pincode: cleanPincode,
      },
      subtotal: calc.subtotal,
      discount: calc.discount,
      shippingFee: calc.shippingFee,
      totalAmount: calc.finalTotal,
      paymentMethod: dto.paymentMethod,
      paymentStatus: dto.paymentMethod === 'cod' ? 'cod_pending' : 'pending',
      orderStatus: dto.paymentMethod === 'cod' ? 'confirmed' : 'created',
      createdAt: new Date().toISOString(),
    };

    let razorpayDetails: { orderId: string; amount: number; currency: string; keyId: string } | null = null;
    const reservationExpiresAt =
      dto.paymentMethod === 'razorpay'
        ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
        : null;

    if (dto.paymentMethod === 'razorpay') {
      // Temporary 15-minute stock reservation to prevent overselling while customer completes checkout
      for (const item of dto.items) {
        const variant = await this.catalogService.findVariant(item.productId, item.size, item.color);
        if (variant) {
          const reserved = await this.catalogService.reserveVariantStock(variant.id, item.quantity);
          if (!reserved) {
            throw new BadRequestException(
              `Stock reservation failed for "${item.title}". Requested quantity exceeds available inventory.`,
            );
          }
        }
      }

      razorpayDetails = await this.razorpayService.createOrder(
        order.totalAmount,
        orderNumber,
        {
          orderNumber,
          customerEmail: order.shippingAddress.email,
          customerPhone: order.shippingAddress.phone,
        },
      );
      order.razorpayOrderId = razorpayDetails.orderId;
    } else {
      // COD Order: Deduct stock immediately
      for (const item of dto.items) {
        const variant = await this.catalogService.findVariant(item.productId, item.size, item.color);
        if (variant) {
          await this.catalogService.commitReservedStock(variant.id, item.quantity, orderNumber);
        } else {
          this.catalogService.reduceStock(item.productId, item.quantity, item.size);
        }
      }

    }

    // Record promotion redemptions if applied
    if (Array.isArray(calc.appliedPromotions) && calc.appliedPromotions.length > 0) {
      for (const promo of calc.appliedPromotions) {
        await this.promotionsService.recordRedemption(
          promo.id,
          order.orderNumber,
          order.shippingAddress.email,
          order.shippingAddress.phone,
          promo.discountAmount,
        );
      }
    }

    // Persist order in store
    this.ordersStore.set(orderNumber, order);

    // Save in Supabase PostgreSQL: normalized order and immutable order_items snapshot
    if (this.supabaseService.isPgConnected()) {
      try {
        const orderInsertRes = await this.supabaseService.query<any>(
          `INSERT INTO orders (
            order_number, idempotency_key, customer_name, customer_email, customer_phone,
            shipping_address, items, subtotal, discount, shipping_fee, tax_amount,
            total_amount, payment_method, payment_status, order_status,
            reservation_expires_at, courier, awb_number, tracking_url, created_at, razorpay_order_id
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
          RETURNING id`,
          [
            order.orderNumber,
            dto.idempotencyKey || null,
            order.shippingAddress.fullName,
            order.shippingAddress.email,
            order.shippingAddress.phone,
            JSON.stringify(order.shippingAddress),
            JSON.stringify(order.items),
            order.subtotal,
            order.discount,
            order.shippingFee,
            0,
            order.totalAmount,
            order.paymentMethod,
            order.paymentStatus,
            order.orderStatus,
            reservationExpiresAt,
            order.courier || null,
            order.awbNumber || null,
            order.trackingUrl || null,
            order.createdAt,
            order.razorpayOrderId || null,
          ],
        );

        const orderDbId = orderInsertRes.rows[0]?.id;

        // Persist immutable line-item snapshot in order_items
        for (const it of calc.verifiedItems) {
          await this.supabaseService.query(
            `INSERT INTO order_items (
              order_id, order_number, product_id, variant_id, sku,
              title, size, color, unit_price, original_price,
              quantity, total_price, image_url, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())`,
            [
              orderDbId,
              order.orderNumber,
              it.productId,
              it.variantId || null,
              it.sku || null,
              it.title,
              it.size || null,
              it.color || null,
              it.price,
              it.originalPrice || it.price,
              it.quantity,
              it.itemTotal,
              it.image || null,
            ],
          );
        }
        this.logger.log(`Order ${order.orderNumber} & items persisted to Supabase PostgreSQL.`);
      } catch (err) {
        // Don't tell the customer the order exists if it was never saved. Reserved stock is
        // released by the reservation cleanup job; the Razorpay order is never paid.
        this.ordersStore.delete(orderNumber);
        this.logger.error(`Could not persist order ${orderNumber}: ${err.message}`);
        throw new ServiceUnavailableException('We could not place your order right now. Please try again.');
      }
    }

    // COD Order: send the confirmation email only after the order is saved.
    if (order.paymentMethod === 'cod') {
      await this.emailService.sendOrderConfirmation({
        orderNumber: order.orderNumber,
        customerEmail: order.shippingAddress.email,
        customerName: order.shippingAddress.fullName,
        customerPhone: order.shippingAddress.phone,
        items: order.items,
        subtotal: order.subtotal,
        discount: order.discount,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        shippingAddress: order.shippingAddress,
      });
    }

    return {
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      razorpay: razorpayDetails,
      message:
        dto.paymentMethod === 'cod'
          ? 'Order confirmed. A confirmation email has been sent to your email.'
          : 'Payment initiated. Please complete transaction via Razorpay.',
    };
  }

  /**
   * Verify Razorpay Payment and send confirmation email
   */
  async verifyPayment(dto: VerifyPaymentDto) {
    const order = await this.loadOrder(dto.orderNumber);
    if (!order || order.paymentMethod !== 'razorpay') {
      throw new NotFoundException(`Order ${dto.orderNumber} not found.`);
    }

    // The signature must be for THIS order's Razorpay order id, otherwise a payment made
    // for a cheaper order could be replayed to confirm this one.
    if (!order.razorpayOrderId || order.razorpayOrderId !== dto.razorpayOrderId) {
      throw new BadRequestException('Payment does not belong to this order.');
    }

    const isValid = this.razorpayService.verifySignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );

    if (!isValid) {
      // Do not change the order or release stock here: anyone can call this endpoint.
      // Unpaid reservations expire through the cleanup job and the payment.failed webhook.
      throw new BadRequestException('Payment signature verification failed.');
    }

    if (order.paymentStatus === 'paid') {
      // Idempotent: a repeat call must not commit stock or send email again.
      return {
        success: true,
        message: 'Payment already verified.',
        orderNumber: order.orderNumber,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        order: this.maskOrder(order),
      };
    }

    order.paymentStatus = 'paid';
    order.orderStatus = 'confirmed';
    order.razorpayPaymentId = dto.razorpayPaymentId;

    // Commit reserved stock for verified online payment
    for (const item of order.items) {
      try {
        const variant = await this.catalogService.findVariant(item.productId, item.size, item.color);
        if (variant) {
          await this.catalogService.commitReservedStock(variant.id, item.quantity, order.orderNumber);
        } else {
          this.catalogService.reduceStock(item.productId, item.quantity, item.size);
        }
      } catch (err) {
        this.logger.warn(`Could not commit stock: ${err.message}`);
      }
    }

    this.ordersStore.set(order.orderNumber, order);

    // Send confirmation email
    await this.emailService.sendOrderConfirmation({
      orderNumber: order.orderNumber,
      customerEmail: order.shippingAddress.email,
      customerName: order.shippingAddress.fullName,
      customerPhone: order.shippingAddress.phone,
      items: order.items,
      subtotal: order.subtotal,
      discount: order.discount,
      shippingFee: order.shippingFee,
      totalAmount: order.totalAmount,
      paymentMethod: order.paymentMethod,
      shippingAddress: order.shippingAddress,
    });

    // Update Supabase PostgreSQL
    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `UPDATE orders SET
            payment_status = 'paid',
            order_status = 'confirmed',
            payment_id = $2,
            updated_at = NOW()
          WHERE order_number = $1`,
          [order.orderNumber, dto.razorpayPaymentId],
        );
      } catch (err) {
        this.logger.warn(`Could not update order in Supabase PostgreSQL: ${err.message}`);
      }
    }

    return {
      success: true,
      message: 'Payment verified and order confirmed! Confirmation email sent.',
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      order: this.maskOrder(order),
    };
  }

  /**
   * Periodically/lazily release stock for checkout reservations that expired after 15 minutes
   */
  async cleanupExpiredReservations(): Promise<{ releasedCount: number }> {
    if (!this.supabaseService.isPgConnected()) return { releasedCount: 0 };

    try {
      const res = await this.supabaseService.query<any>(
        `SELECT id, order_number, items FROM orders
         WHERE payment_status = 'pending' 
           AND order_status = 'created' 
           AND reservation_expires_at < NOW()`,
      );

      let count = 0;
      for (const row of res.rows) {
        const items = typeof row.items === 'string' ? JSON.parse(row.items) : row.items;
        for (const it of items) {
          const variant = await this.catalogService.findVariant(it.productId, it.size, it.color);
          if (variant) {
            await this.catalogService.releaseReservedStock(variant.id, it.quantity);
          }
        }

        await this.supabaseService.query(
          `UPDATE orders SET
             payment_status = 'failed',
             order_status = 'cancelled',
             notes = 'Reservation expired after 15 minutes without payment',
             updated_at = NOW()
           WHERE id = $1`,
          [row.id],
        );
        count++;
      }

      if (count > 0) {
        this.logger.log(`Cleaned up ${count} expired checkout reservations.`);
      }
      return { releasedCount: count };
    } catch (err) {
      this.logger.error(`Error cleaning up expired reservations: ${err.message}`);
      return { releasedCount: 0 };
    }
  }

  /**
   * Authoritative Razorpay Webhook Handler & Payment State Machine
   * Supports: payment.captured, order.paid, payment.failed, refund.created, refund.processed
   */
  async handleWebhook(payload: any, signature: string, rawBody?: any) {
    this.logger.log(`Received Razorpay webhook event: ${payload?.event}`);

    // 1. Raw Body HMAC SHA-256 Signature Verification
    const isValid = this.razorpayService.verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      this.logger.warn('Razorpay webhook signature verification failed.');
      throw new BadRequestException('Invalid webhook signature.');
    }

    const event = payload?.event;
    const eventId = payload?.id || payload?.event_id || (payload?.payload?.payment?.entity?.id ? `evt_${payload.payload.payment.entity.id}_${event}` : null);

    // 2. Webhook Event Idempotency: Reject duplicate processing
    if (eventId && this.supabaseService.isPgConnected()) {
      try {
        const dupCheck = await this.supabaseService.query<any>(
          'SELECT id FROM payment_transactions WHERE event_id = $1 LIMIT 1',
          [eventId],
        );
        if (dupCheck.rows.length > 0) {
          this.logger.log(`Webhook event ${eventId} already processed (idempotent skip).`);
          return { success: true, message: 'Event already processed', duplicate: true };
        }
      } catch (err) {
        this.logger.warn(`Webhook idempotency check error: ${err.message}`);
      }
    }

    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    const orderNumber =
      paymentEntity?.notes?.orderNumber ||
      orderEntity?.receipt ||
      orderEntity?.notes?.orderNumber ||
      refundEntity?.notes?.orderNumber;

    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId = paymentEntity?.id || refundEntity?.payment_id;
    const amountInRupees = paymentEntity?.amount ? paymentEntity.amount / 100 : (orderEntity?.amount ? orderEntity.amount / 100 : 0);

    // 3. Resolve Order (from memory or Supabase PostgreSQL)
    let order: OrderRecord | undefined;
    let orderDbId: string | null = null;

    if (orderNumber) {
      order = this.ordersStore.get(orderNumber);
    }
    if (!order && razorpayOrderId) {
      order = Array.from(this.ordersStore.values()).find(
        (o) => o.razorpayOrderId === razorpayOrderId,
      );
    }

    if (!order && this.supabaseService.isPgConnected()) {
      try {
        const dbRes = await this.supabaseService.query<any>(
          `SELECT * FROM orders 
           WHERE order_number = $1 OR razorpay_order_id = $2
           LIMIT 1`,
          [orderNumber || '', razorpayOrderId || ''],
        );
        if (dbRes.rows[0]) {
          const r = dbRes.rows[0];
          orderDbId = r.id;
          order = {
            orderNumber: r.order_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            shippingAddress: typeof r.shipping_address === 'string' ? JSON.parse(r.shipping_address) : r.shipping_address,
            subtotal: Number(r.subtotal),
            discount: Number(r.discount || 0),
            shippingFee: Number(r.shipping_fee || 0),
            totalAmount: Number(r.total_amount),
            paymentMethod: r.payment_method,
            paymentStatus: r.payment_status,
            orderStatus: r.order_status,
            refundedAmount: Number(r.refunded_amount || 0),
            razorpayOrderId: r.razorpay_order_id,
            razorpayPaymentId: r.razorpay_payment_id,
            courier: r.courier,
            awbNumber: r.awb_number,
            trackingUrl: r.tracking_url,
            createdAt: r.created_at,
          };
          this.ordersStore.set(order.orderNumber, order);
        }
      } catch (err) {
        this.logger.warn(`Database order lookup failed: ${err.message}`);
      }
    }

    if (!order) {
      this.logger.warn(`Webhook received for order ${orderNumber || razorpayOrderId}, but order not found.`);
      return { success: true, message: 'Order not found.' };
    }

    // 4. Payment State Machine Transitions

    // State Transition: PAYMENT.CAPTURED / ORDER.PAID
    if (event === 'payment.captured' || event === 'order.paid') {
      if (order.paymentStatus === 'paid') {
        this.logger.log(`Order ${order.orderNumber} is already marked as paid.`);
        return { success: true, message: 'Already marked as paid.' };
      }

      if (
        (order.razorpayOrderId && razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) ||
        (paymentEntity?.amount && Number(paymentEntity.amount) + 1 < Math.round(order.totalAmount * 100))
      ) {
        this.logger.error(
          `Webhook payment for ${order.orderNumber} does not match the order (Razorpay order or amount). Not marking paid.`,
        );
        return { success: true, message: 'Payment does not match order; flagged for review.' };
      }

      order.paymentStatus = 'paid';
      order.orderStatus = 'confirmed';
      if (razorpayPaymentId) {
        order.razorpayPaymentId = razorpayPaymentId;
      }

      // Commit reserved inventory for variants
      for (const item of order.items) {
        try {
          const variant = await this.catalogService.findVariant(item.productId, item.size, item.color);
          if (variant) {
            await this.catalogService.commitReservedStock(variant.id, item.quantity, order.orderNumber);
          } else {
            this.catalogService.reduceStock(item.productId, item.quantity, item.size);
          }
        } catch (err) {
          this.logger.warn(`Could not commit stock in webhook: ${err.message}`);
        }
      }

      this.ordersStore.set(order.orderNumber, order);

      // Send confirmation email
      await this.emailService.sendOrderConfirmation({
        orderNumber: order.orderNumber,
        customerEmail: order.shippingAddress.email,
        customerName: order.shippingAddress.fullName,
        customerPhone: order.shippingAddress.phone,
        items: order.items,
        subtotal: order.subtotal,
        discount: order.discount,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        shippingAddress: order.shippingAddress,
      });

      // Update Database
      if (this.supabaseService.isPgConnected()) {
        try {
          await this.supabaseService.query(
            `UPDATE orders SET
               payment_status = 'paid',
               order_status = 'confirmed',
               payment_transaction_id = $1,
               payment_captured_at = NOW(),
               updated_at = NOW()
             WHERE order_number = $2`,
            [razorpayPaymentId || null, order.orderNumber],
          );

          // Record payment transaction audit entry
          await this.supabaseService.query(
            `INSERT INTO payment_transactions (
               order_id, order_number, gateway, event_id, event_type,
               gateway_order_id, gateway_payment_id, gateway_signature,
               amount, currency, status, raw_payload
             ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, $7, $8, 'INR', 'captured', $9)`,
            [
              orderDbId,
              order.orderNumber,
              eventId,
              event,
              razorpayOrderId || null,
              razorpayPaymentId || null,
              signature || null,
              amountInRupees,
              JSON.stringify(payload),
            ],
          );
        } catch (err) {
          this.logger.warn(`Could not update order in Supabase PG: ${err.message}`);
        }
      }

      this.logger.log(`✅ Webhook: Order ${order.orderNumber} successfully transitioned to PAID & CONFIRMED.`);
      return { success: true, orderNumber: order.orderNumber, status: 'confirmed' };
    }

    // State Transition: PAYMENT.FAILED
    if (event === 'payment.failed') {
      order.paymentStatus = 'failed';
      order.orderStatus = 'cancelled';
      this.ordersStore.set(order.orderNumber, order);

      // Release reserved inventory back to available pool
      for (const item of order.items) {
        try {
          const variant = await this.catalogService.findVariant(item.productId, item.size, item.color);
          if (variant) {
            await this.catalogService.releaseReservedStock(variant.id, item.quantity);
          }
        } catch (err) {
          this.logger.warn(`Could not release reserved stock in webhook: ${err.message}`);
        }
      }

      const errorCode = paymentEntity?.error_code || 'PAYMENT_FAILED';
      const errorDesc = paymentEntity?.error_description || 'Payment failed during checkout';

      if (this.supabaseService.isPgConnected()) {
        try {
          await this.supabaseService.query(
            `UPDATE orders SET
               payment_status = 'failed',
               order_status = 'cancelled',
               notes = $1,
               updated_at = NOW()
             WHERE order_number = $2`,
            [`Payment failed: ${errorDesc}`, order.orderNumber],
          );

          await this.supabaseService.query(
            `INSERT INTO payment_transactions (
               order_id, order_number, gateway, event_id, event_type,
               gateway_order_id, gateway_payment_id, gateway_signature,
               amount, currency, status, error_code, error_description, raw_payload
             ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, $7, $8, 'INR', 'failed', $9, $10, $11)`,
            [
              orderDbId,
              order.orderNumber,
              eventId,
              event,
              razorpayOrderId || null,
              razorpayPaymentId || null,
              signature || null,
              amountInRupees,
              errorCode,
              errorDesc,
              JSON.stringify(payload),
            ],
          );
        } catch (err) {
          this.logger.warn(`Error updating failed order in PG: ${err.message}`);
        }
      }

      this.logger.log(`⚠️ Webhook: Order ${order.orderNumber} payment failed; reserved inventory released.`);
      return { success: true, orderNumber: order.orderNumber, status: 'failed' };
    }

    // State Transition: REFUND.PROCESSED / REFUND.CREATED
    if (event === 'refund.processed' || event === 'refund.created') {
      const refundAmount = refundEntity?.amount ? Number(refundEntity.amount) / 100 : 0;
      const isFullRefund = refundAmount >= order.totalAmount;

      order.paymentStatus = isFullRefund ? 'refunded' : 'partially_refunded';
      if (isFullRefund) order.orderStatus = 'cancelled';
      this.ordersStore.set(order.orderNumber, order);

      if (this.supabaseService.isPgConnected()) {
        try {
          await this.supabaseService.query(
            `UPDATE orders SET
               payment_status = $1,
               order_status = CASE WHEN $2 THEN 'cancelled' ELSE order_status END,
               refunded_amount = COALESCE(refunded_amount, 0) + $3,
               updated_at = NOW()
             WHERE order_number = $4`,
            [order.paymentStatus, isFullRefund, refundAmount, order.orderNumber],
          );

          await this.supabaseService.query(
            `INSERT INTO payment_transactions (
               order_id, order_number, gateway, event_id, event_type,
               gateway_order_id, gateway_payment_id, amount, currency, status, raw_payload
             ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, $7, 'INR', 'refunded', $8)`,
            [
              orderDbId,
              order.orderNumber,
              eventId,
              event,
              razorpayOrderId || null,
              razorpayPaymentId || null,
              refundAmount,
              JSON.stringify(payload),
            ],
          );
        } catch (err) {
          this.logger.warn(`Error recording refund in PG: ${err.message}`);
        }
      }

      this.logger.log(`💸 Webhook: Order ${order.orderNumber} refund of ₹${refundAmount} recorded.`);
      return { success: true, orderNumber: order.orderNumber, status: order.paymentStatus };
    }

    return { success: true, message: `Ignored event: ${event}` };
  }

  /**
   * Track order by Order Number and Mobile Number
   */
  async trackLookup(dto: TrackLookupDto) {
    const cleanOrderNumber = dto.orderNumber.trim().toUpperCase();
    const cleanPhone = dto.phone.replace(/\D/g, '').slice(-10); // last 10 digits
    const notFound = 'No order found for that order number and mobile number.';

    if (cleanPhone.length !== 10) {
      throw new BadRequestException('Please enter the 10-digit mobile number used at checkout.');
    }

    // Exact match only: no fuzzy or wildcard matching on order numbers.
    const order = await this.loadOrder(cleanOrderNumber);

    const orderPhone = (order?.shippingAddress?.phone || '').replace(/\D/g, '').slice(-10);
    if (!order || !orderPhone || orderPhone !== cleanPhone) {
      // Same message for "no such order" and "wrong phone" so order numbers can't be probed.
      throw new NotFoundException(notFound);
    }

    const statusStepMap: Record<string, number> = {
      created: 1,
      confirmed: 2,
      dispatched: 3,
      delivered: 4,
      cancelled: 0,
    };

    let statusMessage =
      'Order confirmed. Quality inspection and packaging are underway at our fulfillment center.';
    if (order.orderStatus === 'dispatched') {
      statusMessage =
        'Your package has been dispatched from our fulfillment center and is on its way to your destination.';
    } else if (order.orderStatus === 'delivered') {
      statusMessage = 'Your package has been delivered successfully. Thank you for choosing DSS Textiles!';
    } else if (order.orderStatus === 'cancelled') {
      statusMessage = 'This order was cancelled.';
    }

    const masked = this.maskOrder(order);

    return {
      ...masked,
      statusStep: statusStepMap[order.orderStatus] || 2,
      statusMessage,
    };
  }

  /**
   * ADMIN ACTION: Comprehensive Order Fulfillment & Shipment Creation
   */
  async fulfillOrder(
    orderNumber: string,
    options: {
      courier?: 'Shiprocket' | 'Delhivery';
      weightGrams?: number;
      length?: number;
      breadth?: number;
      height?: number;
      pickupDate?: string;
      pickupSlot?: string;
    } = {},
  ) {
    let order = this.ordersStore.get(orderNumber);
    let orderDbId: string | null = null;

    if (!order && this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT * FROM orders WHERE order_number = $1 LIMIT 1`,
          [orderNumber],
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          orderDbId = r.id;
          order = {
            orderNumber: r.order_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            shippingAddress: typeof r.shipping_address === 'string' ? JSON.parse(r.shipping_address) : r.shipping_address,
            subtotal: Number(r.subtotal),
            discount: Number(r.discount || 0),
            shippingFee: Number(r.shipping_fee || 0),
            totalAmount: Number(r.total_amount),
            paymentMethod: r.payment_method,
            paymentStatus: r.payment_status,
            orderStatus: r.order_status,
            refundedAmount: Number(r.refunded_amount || 0),
            razorpayOrderId: r.razorpay_order_id,
            razorpayPaymentId: r.razorpay_payment_id,
            courier: r.courier,
            awbNumber: r.awb_number,
            trackingUrl: r.tracking_url,
            createdAt: r.created_at,
          };
          this.ordersStore.set(order.orderNumber, order);
        }
      } catch (err) {
        this.logger.warn(`Error finding order in DB for fulfillment: ${err.message}`);
      }
    }

    if (!order) {
      throw new NotFoundException(`Order ${orderNumber} not found.`);
    }

    const courier: 'Shiprocket' | 'Delhivery' = options.courier || 'Shiprocket';
    const shipmentData = await this.logisticsService.createShipment({
      orderNumber: order.orderNumber,
      shippingAddress: order.shippingAddress,
      totalAmount: order.totalAmount,
      paymentMethod: order.paymentMethod,
      items: order.items,
      courier,
      weightGrams: options.weightGrams,
      length: options.length,
      breadth: options.breadth,
      height: options.height,
    });

    let pickupToken: string | null = null;
    let pickupStatus: string = shipmentData.status;
    let pickupDate = options.pickupDate || null;
    let pickupSlot = options.pickupSlot || null;

    if (pickupDate && pickupSlot) {
      const pickupRes = await this.logisticsService.schedulePickup(
        shipmentData.awbNumber,
        pickupDate,
        pickupSlot,
      );
      pickupToken = pickupRes.pickupToken;
      pickupStatus = 'pickup_scheduled';
    }

    order.courier = shipmentData.courier;
    order.awbNumber = shipmentData.awbNumber;
    order.trackingUrl = shipmentData.trackingUrl;
    order.orderStatus = 'dispatched';
    order.dispatchedAt = new Date().toISOString();
    this.ordersStore.set(order.orderNumber, order);

    // Persist shipment and updated order in Supabase PostgreSQL
    let createdShipmentId = null;
    if (this.supabaseService.isPgConnected()) {
      try {
        if (!orderDbId) {
          const ordRes = await this.supabaseService.query<any>(
            `SELECT id FROM orders WHERE order_number = $1 LIMIT 1`,
            [order.orderNumber],
          );
          if (ordRes.rows[0]) orderDbId = ordRes.rows[0].id;
        }

        const shipInsert = await this.supabaseService.query<any>(
          `INSERT INTO shipments (
             order_id, order_number, courier, awb_number, tracking_url,
             status, pickup_scheduled_at, pickup_slot, pickup_token,
             weight_grams, length_cm, breadth_cm, height_cm, shipping_rate,
             manifest_data, created_at, updated_at
           ) VALUES (
             $1, $2, $3, $4, $5,
             $6, $7, $8, $9,
             $10, $11, $12, $13, $14,
             $15, NOW(), NOW()
           )
           ON CONFLICT (awb_number) DO UPDATE SET
             status = EXCLUDED.status,
             pickup_scheduled_at = EXCLUDED.pickup_scheduled_at,
             pickup_slot = EXCLUDED.pickup_slot,
             pickup_token = EXCLUDED.pickup_token,
             updated_at = NOW()
           RETURNING *`,
          [
            orderDbId,
            order.orderNumber,
            shipmentData.courier,
            shipmentData.awbNumber,
            shipmentData.trackingUrl,
            pickupStatus,
            pickupDate ? new Date(pickupDate).toISOString() : null,
            pickupSlot,
            pickupToken,
            shipmentData.weightGrams,
            shipmentData.length,
            shipmentData.breadth,
            shipmentData.height,
            shipmentData.shippingRate,
            JSON.stringify(shipmentData.manifestData),
          ],
        );
        if (shipInsert.rows[0]) createdShipmentId = shipInsert.rows[0].id;

        await this.supabaseService.query(
          `UPDATE orders SET
             courier = $1,
             awb_number = $2,
             tracking_url = $3,
             order_status = 'dispatched',
             dispatched_at = NOW(),
             updated_at = NOW()
           WHERE order_number = $4`,
          [order.courier, order.awbNumber, order.trackingUrl, order.orderNumber],
        );
      } catch (err) {
        this.logger.warn(`Could not persist shipment to PG: ${err.message}`);
      }
    }

    // Send dispatch notification email
    await this.emailService.sendDispatchNotification({
      orderNumber: order.orderNumber,
      customerEmail: order.shippingAddress.email,
      customerName: order.shippingAddress.fullName,
      courier: order.courier,
      awbNumber: order.awbNumber,
      trackingUrl: order.trackingUrl,
    }).catch(() => {});

    return {
      success: true,
      message: `Shipment created via ${shipmentData.courier} with AWB ${shipmentData.awbNumber}`,
      shipment: {
        id: createdShipmentId,
        orderNumber: order.orderNumber,
        courier: shipmentData.courier,
        awbNumber: shipmentData.awbNumber,
        trackingUrl: shipmentData.trackingUrl,
        status: pickupStatus,
        pickupScheduledAt: pickupDate,
        pickupSlot,
        pickupToken,
        weightGrams: shipmentData.weightGrams,
        dimensions: `${shipmentData.length}x${shipmentData.breadth}x${shipmentData.height} cm`,
        shippingRate: shipmentData.shippingRate,
        manifestData: shipmentData.manifestData,
      },
      order,
    };
  }

  /**
   * ADMIN ACTION: Assign Courier (Shiprocket or Delhivery)
   */
  async assignCourier(orderNumber: string, courier: 'Shiprocket' | 'Delhivery') {
    return this.fulfillOrder(orderNumber, { courier });
  }

  async getAllShipments() {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT s.*, o.shipping_address, o.payment_method, o.total_amount, o.order_status as order_status_curr
           FROM shipments s
           LEFT JOIN orders o ON s.order_id = o.id OR s.order_number = o.order_number
           ORDER BY s.created_at DESC`,
        );
        return res.rows;
      } catch (err) {
        this.logger.warn(`Error querying shipments: ${err.message}`);
      }
    }
    return [];
  }

  async getShipment(identifier: string) {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT s.*, o.shipping_address, o.items, o.payment_method, o.total_amount
           FROM shipments s
           LEFT JOIN orders o ON s.order_id = o.id OR s.order_number = o.order_number
           WHERE s.awb_number = $1 OR s.order_number = $1
           LIMIT 1`,
          [identifier],
        );
        if (res.rows[0]) return res.rows[0];
      } catch (err) {
        this.logger.warn(`Error getting shipment ${identifier}: ${err.message}`);
      }
    }
    throw new NotFoundException(`Shipment ${identifier} not found.`);
  }

  async schedulePickup(awbNumber: string, pickupDate: string, pickupSlot: string) {
    const pickupRes = await this.logisticsService.schedulePickup(awbNumber, pickupDate, pickupSlot);
    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `UPDATE shipments SET
             status = 'pickup_scheduled',
             pickup_scheduled_at = $1,
             pickup_slot = $2,
             pickup_token = $3,
             updated_at = NOW()
           WHERE awb_number = $4`,
          [new Date(pickupDate).toISOString(), pickupSlot, pickupRes.pickupToken, awbNumber],
        );
      } catch (err) {
        this.logger.warn(`Error updating pickup schedule in PG: ${err.message}`);
      }
    }
    return pickupRes;
  }

  async updateShipmentStatus(awbNumber: string, status: string) {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `UPDATE shipments SET
             status = $1,
             updated_at = NOW()
           WHERE awb_number = $2
           RETURNING *`,
          [status, awbNumber],
        );
        const shipment = res.rows[0];
        if (shipment && status === 'delivered') {
          await this.supabaseService.query(
            `UPDATE orders SET
               order_status = 'delivered',
               delivered_at = NOW(),
               updated_at = NOW()
             WHERE order_number = $1`,
            [shipment.order_number],
          );
          const memOrder = this.ordersStore.get(shipment.order_number);
          if (memOrder) {
            memOrder.orderStatus = 'delivered';
            memOrder.deliveredAt = new Date().toISOString();
          }
        }
        return { success: true, shipment };
      } catch (err) {
        this.logger.warn(`Error updating shipment status: ${err.message}`);
      }
    }
    return { success: true, awbNumber, status };
  }

  async getShippingLabel(awbNumber: string) {
    const shipment = await this.getShipment(awbNumber);
    const manifest = shipment.manifest_data || {};
    return {
      success: true,
      shipmentId: shipment.id,
      awbNumber: shipment.awb_number,
      orderNumber: shipment.order_number,
      courier: shipment.courier,
      status: shipment.status,
      weightGrams: shipment.weight_grams,
      dimensions: `${shipment.length_cm}x${shipment.breadth_cm}x${shipment.height_cm} cm`,
      pickupToken: shipment.pickup_token,
      pickupScheduledAt: shipment.pickup_scheduled_at,
      label: manifest,
    };
  }

  /**
   * ADMIN ACTION: Update general status
   */
  async updateOrderStatus(orderNumber: string, status: OrderRecord['orderStatus']) {
    const order = this.ordersStore.get(orderNumber);
    if (!order) {
      throw new NotFoundException(`Order ${orderNumber} not found.`);
    }

    order.orderStatus = status;
    if (status === 'dispatched') {
      order.dispatchedAt = new Date().toISOString();
      await this.emailService
        .sendDispatchNotification({
          orderNumber: order.orderNumber,
          customerEmail: order.shippingAddress.email,
          customerName: order.shippingAddress.fullName,
        })
        .catch(() => {});
    } else if (status === 'delivered') {
      order.deliveredAt = new Date().toISOString();
    }

    this.ordersStore.set(orderNumber, order);

    // Update status in Supabase PostgreSQL if connected
    if (this.supabaseService.isPgConnected()) {
      try {
        await this.supabaseService.query(
          `UPDATE orders SET
            order_status = $1,
            dispatched_at = $2,
            delivered_at = $3
          WHERE order_number = $4`,
          [order.orderStatus, order.dispatchedAt || null, order.deliveredAt || null, order.orderNumber],
        );
      } catch (err) {
        this.logger.warn(`Could not update order status in Supabase PostgreSQL: ${err.message}`);
      }
    }

    return { success: true, order };
  }

  /**
   * ADMIN ACTION: Get all orders
   */
  async getAllOrders(statusFilter?: string) {
    if (this.supabaseService.isPgConnected()) {
      try {
        const res = await this.supabaseService.query<any>(
          `SELECT * FROM orders ORDER BY created_at DESC`,
        );
        for (const r of res.rows) {
          const order: OrderRecord = {
            orderNumber: r.order_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            shippingAddress:
              typeof r.shipping_address === 'string'
                ? JSON.parse(r.shipping_address)
                : r.shipping_address,
            subtotal: Number(r.subtotal),
            discount: Number(r.discount || 0),
            shippingFee: Number(r.shipping_fee || 0),
            totalAmount: Number(r.total_amount),
            paymentMethod: r.payment_method,
            paymentStatus: r.payment_status,
            orderStatus: r.order_status,
            refundedAmount: Number(r.refunded_amount || 0),
            razorpayOrderId: r.razorpay_order_id,
            razorpayPaymentId: r.razorpay_payment_id,
            courier: r.courier,
            awbNumber: r.awb_number,
            trackingUrl: r.tracking_url,
            dispatchedAt: r.dispatched_at,
            deliveredAt: r.delivered_at,
            createdAt: r.created_at,
          };
          this.ordersStore.set(order.orderNumber, order);
        }
      } catch (err) {
        this.logger.warn(`Could not load orders from Supabase PG: ${err.message}`);
      }
    }

    let list = Array.from(this.ordersStore.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    if (statusFilter && statusFilter !== 'all') {
      list = list.filter((o) => o.orderStatus === statusFilter);
    }

    return list;
  }

  async getOrder(orderNumber: string) {
    const order = await this.loadOrder(String(orderNumber || '').trim().toUpperCase());
    if (!order) {
      throw new NotFoundException(`Order ${orderNumber} not found.`);
    }
    return this.maskOrder(order);
  }
}
