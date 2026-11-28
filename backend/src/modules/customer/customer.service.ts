import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import {
  hashPassword as hashPasswordSecure,
  requireSecret,
  safeEqual,
  signJwt,
  verifyJwt,
  verifyPasswordHash,
} from '../../common/security/security.util';

const CUSTOMER_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
import { SupabaseService } from '../../services/supabase/supabase.service';
import { RedisService } from '../../services/redis/redis.service';
import {
  CreateAddressDto,
  CreateReturnRequestDto,
  CreateReviewDto,
  LoginCustomerDto,
  RegisterCustomerDto,
  UpdateAddressDto,
  UpdateProfileDto,
} from './dto/customer.dto';

export interface CustomerRecord {
  id: string;
  email: string;
  phone?: string;
  fullName: string;
  isVerified: boolean;
  createdAt: string;
}

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);
  private readonly secretKey: string;

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.secretKey = requireSecret('JWT_SECRET', this.configService.get<string>('JWT_SECRET'));
  }

  /* ---------------- AUTHENTICATION & HASHING ---------------- */

  private hashPassword(password: string): string {
    return hashPasswordSecure(password);
  }

  /** Old accounts used HMAC-SHA256 with one shared salt; they are re-hashed on next login. */
  private verifyPassword(password: string, stored: string): { ok: boolean; legacy: boolean } {
    if (!stored) return { ok: false, legacy: false };
    if (stored.startsWith('pbkdf2$')) return { ok: verifyPasswordHash(password, stored), legacy: false };
    const legacyHash = crypto.createHmac('sha256', 'dss_textiles_salt_2026').update(password).digest('hex');
    return { ok: safeEqual(legacyHash, stored), legacy: true };
  }

  generateToken(customerId: string, email: string): string {
    const now = Date.now();
    return `dbc_${signJwt({ sub: customerId, email, iat: now, exp: now + CUSTOMER_TOKEN_TTL_MS }, this.secretKey)}`;
  }

  async verifyToken(token: string): Promise<CustomerRecord | null> {
    try {
      if (typeof token !== 'string' || !token.startsWith('dbc_')) return null;
      const payload = verifyJwt<{ sub: string }>(token.substring(4), this.secretKey);
      const customerId = payload?.sub;
      if (!customerId) return null;

      const res = await this.supabaseService.query<any>(
        `SELECT id, email, phone, full_name, is_verified, created_at FROM customers WHERE id = $1 LIMIT 1`,
        [customerId],
      );

      if (!res.rows[0]) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        email: r.email,
        phone: r.phone,
        fullName: r.full_name,
        isVerified: r.is_verified,
        createdAt: r.created_at,
      };
    } catch (err) {
      this.logger.warn(`Token verification failed: ${err.message}`);
      return null;
    }
  }

  async register(dto: RegisterCustomerDto) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const existing = await this.supabaseService.query<any>(
      `SELECT id FROM customers WHERE LOWER(email) = $1 LIMIT 1`,
      [cleanEmail],
    );

    if (existing.rows.length > 0) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const passwordHash = this.hashPassword(dto.password);
    const insertRes = await this.supabaseService.query<any>(
      `INSERT INTO customers (email, full_name, phone, password_hash, is_verified, created_at, updated_at)
       VALUES ($1, $2, $3, $4, false, NOW(), NOW())
       RETURNING id, email, full_name, phone, is_verified, created_at`,
      [cleanEmail, dto.fullName.trim(), dto.phone?.trim() || null, passwordHash],
    );

    const customer = insertRes.rows[0];

    // Guest orders are NOT linked by email here: the email has not been verified, so linking
    // would let anyone read another person's orders by registering with their address.
    // Link them only after an email verification step (see getCustomerOrders).

    const token = this.generateToken(customer.id, customer.email);
    return {
      success: true,
      message: 'Account created successfully.',
      customer: {
        id: customer.id,
        email: customer.email,
        fullName: customer.full_name,
        phone: customer.phone,
        isVerified: customer.is_verified,
      },
      token,
    };
  }

  async login(dto: LoginCustomerDto) {
    const cleanEmail = dto.email.trim().toLowerCase();
    const res = await this.supabaseService.query<any>(
      `SELECT id, email, full_name, phone, password_hash, is_verified FROM customers WHERE LOWER(email) = $1 LIMIT 1`,
      [cleanEmail],
    );

    const user = res.rows[0];
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const check = this.verifyPassword(dto.password, user.password_hash);
    if (!check.ok) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    if (check.legacy) {
      try {
        await this.supabaseService.query(
          `UPDATE customers SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
          [this.hashPassword(dto.password), user.id],
        );
      } catch (err) {
        this.logger.warn(`Could not upgrade password hash: ${err.message}`);
      }
    }

    const token = this.generateToken(user.id, user.email);
    return {
      success: true,
      customer: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        isVerified: user.is_verified,
      },
      token,
    };
  }

  /* ---------------- PROFILE ---------------- */

  async getProfile(customerId: string) {
    const custRes = await this.supabaseService.query<any>(
      `SELECT id, email, full_name, phone, is_verified, created_at FROM customers WHERE id = $1 LIMIT 1`,
      [customerId],
    );

    const customer = custRes.rows[0];
    if (!customer) throw new NotFoundException('Customer profile not found.');

    const statsRes = await this.supabaseService.query<any>(
      `SELECT COUNT(*) as total_orders, COALESCE(SUM(total_amount), 0) as total_spent
       FROM orders WHERE customer_id = $1 OR LOWER(shipping_address->>'email') = $2`,
      [customerId, customer.email.toLowerCase()],
    );

    const stats = statsRes.rows[0] || { total_orders: 0, total_spent: 0 };

    return {
      id: customer.id,
      email: customer.email,
      fullName: customer.full_name,
      phone: customer.phone,
      isVerified: customer.is_verified,
      createdAt: customer.created_at,
      stats: {
        totalOrders: Number(stats.total_orders || 0),
        totalSpent: Number(stats.total_spent || 0),
      },
    };
  }

  async updateProfile(customerId: string, dto: UpdateProfileDto) {
    const updates: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (dto.fullName) {
      updates.push(`full_name = $${idx++}`);
      values.push(dto.fullName.trim());
    }
    if (dto.phone !== undefined) {
      updates.push(`phone = $${idx++}`);
      values.push(dto.phone?.trim() || null);
    }

    if (updates.length === 0) return this.getProfile(customerId);

    updates.push(`updated_at = NOW()`);
    values.push(customerId);

    await this.supabaseService.query(
      `UPDATE customers SET ${updates.join(', ')} WHERE id = $${idx}`,
      values,
    );

    return this.getProfile(customerId);
  }

  /* ---------------- ADDRESS BOOK ---------------- */

  async getAddresses(customerId: string) {
    const res = await this.supabaseService.query<any>(
      `SELECT * FROM customer_addresses 
       WHERE customer_id = $1 
       ORDER BY is_default DESC, created_at DESC`,
      [customerId],
    );
    return res.rows;
  }

  async addAddress(customerId: string, dto: CreateAddressDto) {
    if (dto.isDefault) {
      await this.supabaseService.query(
        `UPDATE customer_addresses SET is_default = false WHERE customer_id = $1`,
        [customerId],
      );
    }

    const countRes = await this.supabaseService.query<any>(
      `SELECT COUNT(*) as c FROM customer_addresses WHERE customer_id = $1`,
      [customerId],
    );
    const isFirstAddress = Number(countRes.rows[0]?.c || 0) === 0;
    const isDefault = dto.isDefault || isFirstAddress;

    const res = await this.supabaseService.query<any>(
      `INSERT INTO customer_addresses (
         customer_id, full_name, phone, address_line1, address_line2,
         city, state, pincode, is_default, address_type, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING *`,
      [
        customerId,
        dto.fullName.trim(),
        dto.phone.trim(),
        dto.addressLine1.trim(),
        dto.addressLine2?.trim() || null,
        dto.city.trim(),
        dto.state.trim(),
        dto.pincode.trim(),
        isDefault,
        dto.addressType || 'home',
      ],
    );

    return res.rows[0];
  }

  async updateAddress(customerId: string, addressId: string, dto: UpdateAddressDto) {
    if (dto.isDefault) {
      await this.supabaseService.query(
        `UPDATE customer_addresses SET is_default = false WHERE customer_id = $1`,
        [customerId],
      );
    }

    const res = await this.supabaseService.query<any>(
      `UPDATE customer_addresses SET
         full_name = COALESCE($1, full_name),
         phone = COALESCE($2, phone),
         address_line1 = COALESCE($3, address_line1),
         address_line2 = COALESCE($4, address_line2),
         city = COALESCE($5, city),
         state = COALESCE($6, state),
         pincode = COALESCE($7, pincode),
         is_default = COALESCE($8, is_default),
         address_type = COALESCE($9, address_type),
         updated_at = NOW()
       WHERE id = $10 AND customer_id = $11
       RETURNING *`,
      [
        dto.fullName,
        dto.phone,
        dto.addressLine1,
        dto.addressLine2,
        dto.city,
        dto.state,
        dto.pincode,
        dto.isDefault,
        dto.addressType,
        addressId,
        customerId,
      ],
    );

    if (!res.rows[0]) throw new NotFoundException('Address not found.');
    return res.rows[0];
  }

  async deleteAddress(customerId: string, addressId: string) {
    const res = await this.supabaseService.query(
      `DELETE FROM customer_addresses WHERE id = $1 AND customer_id = $2`,
      [addressId, customerId],
    );
    return { success: true, deleted: true };
  }

  /* ---------------- ORDERS & RETURNS ---------------- */

  /** `verifiedEmail` is only passed for accounts whose email has been verified. */
  async getCustomerOrders(customerId: string, verifiedEmail: string | null) {
    const res = await this.supabaseService.query<any>(
      `SELECT o.*, 
         COALESCE(
           json_agg(
             json_build_object(
               'id', oi.id,
               'productId', oi.product_id,
               'title', oi.title,
               'size', oi.size,
               'color', oi.color,
               'price', oi.unit_price,
               'quantity', oi.quantity,
               'totalPrice', oi.total_price,
               'image', oi.image_url
             )
           ) FILTER (WHERE oi.id IS NOT NULL),
           '[]'::json
         ) as order_items
       FROM orders o
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.customer_id = $1 OR ($2::text IS NOT NULL AND LOWER(o.shipping_address->>'email') = $2)
       GROUP BY o.id
       ORDER BY o.created_at DESC`,
      [customerId, verifiedEmail ? verifiedEmail.toLowerCase() : null],
    );

    return res.rows.map((r) => ({
      orderNumber: r.order_number,
      totalAmount: Number(r.total_amount),
      subtotal: Number(r.subtotal),
      discount: Number(r.discount || 0),
      shippingFee: Number(r.shipping_fee || 0),
      paymentMethod: r.payment_method,
      paymentStatus: r.payment_status,
      orderStatus: r.order_status,
      courier: r.courier,
      awbNumber: r.awb_number,
      trackingUrl: r.tracking_url,
      dispatchedAt: r.dispatched_at,
      deliveredAt: r.delivered_at,
      createdAt: r.created_at,
      shippingAddress: typeof r.shipping_address === 'string' ? JSON.parse(r.shipping_address) : r.shipping_address,
      items: r.order_items?.length > 0 ? r.order_items : (typeof r.items === 'string' ? JSON.parse(r.items) : r.items),
    }));
  }

  async createReturnRequest(
    customerId: string,
    customerEmail: string,
    customerPhone: string,
    dto: CreateReturnRequestDto,
    customerVerified = false,
  ) {
    const orderRes = await this.supabaseService.query<any>(
      `SELECT id, order_number, order_status, items, customer_id, shipping_address
       FROM orders WHERE order_number = $1 LIMIT 1`,
      [dto.orderNumber.trim().toUpperCase()],
    );

    const order = orderRes.rows[0];
    const shipping =
      typeof order?.shipping_address === 'string' ? JSON.parse(order.shipping_address) : order?.shipping_address;
    const ownsOrder =
      order &&
      (order.customer_id === customerId ||
        (customerVerified &&
          String(shipping?.email || '').toLowerCase() === String(customerEmail || '').toLowerCase()));
    if (!ownsOrder) throw new NotFoundException(`Order ${dto.orderNumber} not found.`);

    const insertRes = await this.supabaseService.query<any>(
      `INSERT INTO order_return_requests (
         order_id, order_number, customer_id, customer_email, customer_phone,
         request_type, reason, details, items, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending', NOW(), NOW())
       RETURNING *`,
      [
        order.id,
        order.order_number,
        customerId,
        customerEmail,
        customerPhone || '9999999999',
        dto.requestType,
        dto.reason,
        dto.details || null,
        JSON.stringify(dto.items || []),
      ],
    );

    return {
      success: true,
      message: `${dto.requestType.toUpperCase()} request submitted successfully. Our team will review it within 24 hours.`,
      returnRequest: insertRes.rows[0],
    };
  }

  async getCustomerReturns(customerId: string) {
    const res = await this.supabaseService.query<any>(
      `SELECT * FROM order_return_requests WHERE customer_id = $1 ORDER BY created_at DESC`,
      [customerId],
    );
    return res.rows;
  }

  /* ---------------- SERVER-SYNCHRONIZED WISHLIST ---------------- */

  async getWishlist(customerId: string) {
    const res = await this.supabaseService.query<any>(
      `SELECT w.product_id, p.title, p.price::float, p.original_price::float as "compareAtPrice", p.images, p.category_slug as category, p.handle, p.in_stock as "inStock"
       FROM customer_wishlist w
       JOIN products p ON w.product_id = p.id
       WHERE w.customer_id = $1
       ORDER BY w.created_at DESC`,
      [customerId],
    );

    return {
      productIds: res.rows.map((r) => r.product_id),
      items: res.rows.map((r) => ({
        id: r.product_id,
        title: r.title,
        price: Number(r.price),
        compareAtPrice: Number(r.compareAtPrice || r.price),
        images: r.images,
        category: r.category,
        handle: r.handle,
        inStock: r.inStock,
      })),
    };
  }

  async toggleWishlist(customerId: string, productId: string) {
    const existing = await this.supabaseService.query<any>(
      `SELECT id FROM customer_wishlist WHERE customer_id = $1 AND product_id = $2 LIMIT 1`,
      [customerId, productId],
    );

    let isAdded = false;
    if (existing.rows.length > 0) {
      await this.supabaseService.query(
        `DELETE FROM customer_wishlist WHERE customer_id = $1 AND product_id = $2`,
        [customerId, productId],
      );
    } else {
      await this.supabaseService.query(
        `INSERT INTO customer_wishlist (customer_id, product_id, created_at)
         VALUES ($1, $2, NOW())`,
        [customerId, productId],
      );
      isAdded = true;
    }

    const allRes = await this.supabaseService.query<any>(
      `SELECT product_id FROM customer_wishlist WHERE customer_id = $1`,
      [customerId],
    );

    return {
      success: true,
      isWishlisted: isAdded,
      productIds: allRes.rows.map((r) => r.product_id),
    };
  }

  /* ---------------- PRODUCT REVIEWS & RATINGS ---------------- */

  async createReview(
    customerId: string | null,
    customerName: string,
    dto: CreateReviewDto,
  ) {
    // Check if customer is a verified buyer via order number
    let isVerified = false;
    let verifiedOrderId: string | null = null;
    if (dto.orderNumber && dto.orderNumber.trim()) {
      // Exact match on a paid/confirmed order (no wildcards).
      const ordCheck = await this.supabaseService.query<any>(
        `SELECT id FROM orders
         WHERE order_number = $1
           AND payment_status IN ('paid', 'cod_pending')
           AND order_status IN ('confirmed', 'dispatched', 'delivered')
         LIMIT 1`,
        [dto.orderNumber.trim().toUpperCase()],
      );
      if (ordCheck.rows.length > 0) {
        isVerified = true;
        verifiedOrderId = ordCheck.rows[0].id;
      }
    }

    const cleanRating = Math.min(5, Math.max(1, Number(dto.rating) || 5));
    const cleanName = (dto.customerName || customerName || 'Verified Buyer').trim();

    const res = await this.supabaseService.query<any>(
      `INSERT INTO product_reviews (
         product_id, customer_id, customer_name, order_id, rating,
         title, comment, is_verified_purchase, status, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING *`,
      [
        dto.productId,
        customerId,
        cleanName,
        verifiedOrderId,
        cleanRating,
        dto.title ? dto.title.trim() : null,
        dto.comment.trim(),
        isVerified,
        isVerified ? 'approved' : 'pending',
      ],
    );

    // Invalidate product caches
    if (dto.productId) {
      await this.redisService.del(`catalog:product:${dto.productId.toLowerCase()}`);
      await this.redisService.delByPattern('catalog:products:list:*');
    }

    return {
      success: true,
      message: isVerified
        ? 'Thank you! Your verified review has been published.'
        : 'Thank you! Your review will appear once our team has approved it.',
      review: res.rows[0],
    };
  }

  async getProductReviews(productId: string) {
    if (!this.supabaseService.isPgConnected()) {
      return { averageRating: 5.0, totalReviews: 0, ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, reviews: [] };
    }
    const res = await this.supabaseService.query<any>(
      `SELECT id, customer_name, rating, title, comment, is_verified_purchase, created_at
       FROM product_reviews
       WHERE product_id = $1 AND status = 'approved'
       ORDER BY created_at DESC`,
      [productId],
    );

    const count = res.rows.length;
    const avg = count > 0 ? res.rows.reduce((sum, r) => sum + Number(r.rating), 0) / count : 5.0;

    const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of res.rows) {
      const rNum = Number(r.rating) || 5;
      if (breakdown[rNum] !== undefined) breakdown[rNum]++;
    }

    return {
      averageRating: count > 0 ? Number(avg.toFixed(1)) : 5.0,
      totalReviews: count,
      ratingBreakdown: breakdown,
      reviews: res.rows,
    };
  }

  async getFeaturedReviews() {
    if (!this.supabaseService.isPgConnected()) return [];
    const res = await this.supabaseService.query<any>(
      `SELECT r.id, r.customer_name as name, r.rating, r.title, r.comment, r.is_verified_purchase, r.created_at,
              p.title as product
       FROM product_reviews r
       JOIN products p ON r.product_id = p.id
       WHERE r.status = 'approved'
       ORDER BY r.created_at DESC
       LIMIT 6`,
    );
    return res.rows;
  }

  /* ---------------- ADMIN ENDPOINTS ---------------- */

  async adminGetAllCustomers() {
    try {
      const res = await this.supabaseService.query<any>(
        `SELECT 
           COALESCE(NULLIF(customer_phone, ''), NULLIF(shipping_address->>'phone', '')) as phone,
           MAX(COALESCE(NULLIF(customer_name, ''), NULLIF(shipping_address->>'fullName', 'Customer'))) as full_name,
           MAX(COALESCE(NULLIF(customer_email, ''), NULLIF(shipping_address->>'email', ''))) as email,
           MAX(COALESCE(shipping_address->>'city', '')) as city,
           MAX(COALESCE(shipping_address->>'state', '')) as state,
           MAX(order_number) as latest_order_number,
           COUNT(id) as order_count,
           COALESCE(SUM(total_amount), 0) as total_spent,
           MIN(created_at) as first_order_date,
           MAX(created_at) as last_order_date
         FROM orders
         WHERE (customer_phone IS NOT NULL AND customer_phone != '') 
            OR (shipping_address->>'phone' IS NOT NULL AND shipping_address->>'phone' != '')
            OR (customer_email IS NOT NULL AND customer_email != '')
         GROUP BY COALESCE(NULLIF(customer_phone, ''), NULLIF(shipping_address->>'phone', ''), NULLIF(customer_email, ''), id::text)
         ORDER BY last_order_date DESC`,
      );
      if (res && res.rows && res.rows.length > 0) {
        return res.rows;
      }
    } catch (err) {
      this.logger.warn(`Could not extract customers directly from orders SQL: ${err.message}`);
    }
    return [];
  }

  async adminGetAllReturns() {
    const res = await this.supabaseService.query<any>(
      `SELECT r.*, o.total_amount, o.courier, o.awb_number
       FROM order_return_requests r
       LEFT JOIN orders o ON r.order_id = o.id
       ORDER BY r.created_at DESC`,
    );
    return res.rows;
  }

  async adminUpdateReturnStatus(id: string, status: string, adminNotes?: string) {
    const res = await this.supabaseService.query<any>(
      `UPDATE order_return_requests SET
         status = $1,
         admin_notes = COALESCE($2, admin_notes),
         updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, adminNotes || null, id],
    );
    return res.rows[0];
  }

  async adminGetAllReviews() {
    const res = await this.supabaseService.query<any>(
      `SELECT r.*, p.title as product_title, p.images as product_images
       FROM product_reviews r
       JOIN products p ON r.product_id = p.id
       ORDER BY r.created_at DESC`,
    );
    return res.rows;
  }

  async adminUpdateReviewStatus(id: string, status: string) {
    const res = await this.supabaseService.query<any>(
      `UPDATE product_reviews SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id],
    );
    const updated = res.rows[0];
    if (updated?.product_id) {
      await this.redisService.del(`catalog:product:${updated.product_id.toLowerCase()}`);
      await this.redisService.delByPattern('catalog:products:list:*');
    }
    return updated;
  }

  async adminDeleteReview(id: string) {
    const res = await this.supabaseService.query<any>(
      `DELETE FROM product_reviews WHERE id = $1 RETURNING product_id`,
      [id],
    );
    const deleted = res.rows[0];
    if (deleted?.product_id) {
      await this.redisService.del(`catalog:product:${deleted.product_id.toLowerCase()}`);
      await this.redisService.delByPattern('catalog:products:list:*');
    }
    return { success: true, message: 'Review deleted successfully.' };
  }
}
