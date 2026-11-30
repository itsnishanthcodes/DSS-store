import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { RedisService } from '../../services/redis/redis.service';
import { CreatePromotionDto, UpdatePromotionDto } from './dto/promotion.dto';
import {
  AppliedPromotion,
  CartEvaluationContext,
  CartEvaluationItem,
  PromotionEvaluationResult,
  PromotionItem,
} from './promotions.interface';

@Injectable()
export class PromotionsService {
  private readonly logger = new Logger(PromotionsService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly redisService: RedisService,
  ) {}

  /* =========================================================================
     ADMIN CRUD & QUERY METHODS
  ========================================================================= */

  async getAllPromotions(): Promise<PromotionItem[]> {
    if (!this.supabaseService.isPgConnected()) {
      return this.getFallbackPromotions();
    }

    try {
      const res = await this.supabaseService.query<any>(
        `SELECT 
           id, name, description, code, promo_type as "promoType",
           is_automatic as "isAutomatic", is_active as "isActive", priority,
           is_stackable as "isStackable", min_cart_value as "minCartValue",
           min_quantity as "minQuantity", max_discount_amount as "maxDiscountAmount",
           discount_percentage as "discountPercentage", discount_amount as "discountAmount",
           bxgy_buy_qty as "bxgyBuyQty", bxgy_get_qty as "bxgyGetQty",
           bxgy_discount_percentage as "bxgyDiscountPercentage",
           eligible_categories as "eligibleCategories", eligible_products as "eligibleProducts",
           excluded_products as "excludedProducts", eligible_payment_methods as "eligiblePaymentMethods",
           new_customer_only as "newCustomerOnly", total_usage_limit as "totalUsageLimit",
           per_customer_usage_limit as "perCustomerUsageLimit", current_usage_count as "currentUsageCount",
           starts_at as "startsAt", ends_at as "endsAt",
           created_at as "createdAt", updated_at as "updatedAt"
         FROM promotions
         ORDER BY priority DESC, created_at DESC`,
      );

      return res.rows.map(this.mapDbPromotion);
    } catch (err) {
      this.logger.error(`Failed to load promotions: ${err.message}`);
      return this.getFallbackPromotions();
    }
  }

  async getActivePromotions(): Promise<PromotionItem[]> {
    const cached = await this.redisService.get<PromotionItem[]>('promotions:active');
    if (cached && Array.isArray(cached) && cached.length > 0) {
      return cached;
    }

    if (!this.supabaseService.isPgConnected()) {
      return this.getFallbackPromotions();
    }

    try {
      const res = await this.supabaseService.query<any>(
        `SELECT 
           id, name, description, code, promo_type as "promoType",
           is_automatic as "isAutomatic", is_active as "isActive", priority,
           is_stackable as "isStackable", min_cart_value as "minCartValue",
           min_quantity as "minQuantity", max_discount_amount as "maxDiscountAmount",
           discount_percentage as "discountPercentage", discount_amount as "discountAmount",
           bxgy_buy_qty as "bxgyBuyQty", bxgy_get_qty as "bxgyGetQty",
           bxgy_discount_percentage as "bxgyDiscountPercentage",
           eligible_categories as "eligibleCategories", eligible_products as "eligibleProducts",
           excluded_products as "excludedProducts", eligible_payment_methods as "eligiblePaymentMethods",
           new_customer_only as "newCustomerOnly", total_usage_limit as "totalUsageLimit",
           per_customer_usage_limit as "perCustomerUsageLimit", current_usage_count as "currentUsageCount",
           starts_at as "startsAt", ends_at as "endsAt"
         FROM promotions
         WHERE is_active = true
           AND (starts_at IS NULL OR starts_at <= NOW())
           AND (ends_at IS NULL OR ends_at >= NOW())
           AND (total_usage_limit IS NULL OR current_usage_count < total_usage_limit)
         ORDER BY priority DESC`,
      );

      const items = res.rows.map(this.mapDbPromotion);
      await this.redisService.set('promotions:active', items, 300); // 5 min TTL
      return items;
    } catch (err) {
      this.logger.error(`Failed to query active promotions: ${err.message}`);
      return this.getFallbackPromotions();
    }
  }

  async createPromotion(dto: CreatePromotionDto): Promise<PromotionItem> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database connection required to create promotions.');
    }

    const cleanCode = dto.code ? dto.code.trim().toUpperCase() : null;

    try {
      const res = await this.supabaseService.query<any>(
        `INSERT INTO promotions (
           name, description, code, promo_type, is_automatic, is_active,
           priority, is_stackable, min_cart_value, min_quantity,
           max_discount_amount, discount_percentage, discount_amount,
           bxgy_buy_qty, bxgy_get_qty, bxgy_discount_percentage,
           eligible_categories, eligible_products, excluded_products,
           eligible_payment_methods, new_customer_only, total_usage_limit,
           per_customer_usage_limit, starts_at, ends_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, $10,
           $11, $12, $13,
           $14, $15, $16,
           $17, $18, $19,
           $20, $21, $22,
           $23, $24, $25
         ) RETURNING 
           id, name, description, code, promo_type as "promoType",
           is_automatic as "isAutomatic", is_active as "isActive", priority,
           is_stackable as "isStackable", min_cart_value as "minCartValue",
           min_quantity as "minQuantity", max_discount_amount as "maxDiscountAmount",
           discount_percentage as "discountPercentage", discount_amount as "discountAmount",
           bxgy_buy_qty as "bxgyBuyQty", bxgy_get_qty as "bxgyGetQty",
           bxgy_discount_percentage as "bxgyDiscountPercentage",
           eligible_categories as "eligibleCategories", eligible_products as "eligibleProducts",
           excluded_products as "excludedProducts", eligible_payment_methods as "eligiblePaymentMethods",
           new_customer_only as "newCustomerOnly", total_usage_limit as "totalUsageLimit",
           per_customer_usage_limit as "perCustomerUsageLimit", current_usage_count as "currentUsageCount",
           starts_at as "startsAt", ends_at as "endsAt",
           created_at as "createdAt", updated_at as "updatedAt"`,
        [
          dto.name,
          dto.description || null,
          cleanCode,
          dto.promoType,
          Boolean(dto.isAutomatic),
          Boolean(dto.isActive !== false),
          Number(dto.priority ?? 10),
          Boolean(dto.isStackable),
          Number(dto.minCartValue ?? 0),
          Number(dto.minQuantity ?? 0),
          dto.maxDiscountAmount ? Number(dto.maxDiscountAmount) : null,
          dto.discountPercentage ? Number(dto.discountPercentage) : null,
          dto.discountAmount ? Number(dto.discountAmount) : null,
          Number(dto.bxgyBuyQty ?? 0),
          Number(dto.bxgyGetQty ?? 0),
          Number(dto.bxgyDiscountPercentage ?? 100),
          dto.eligibleCategories || [],
          dto.eligibleProducts || [],
          dto.excludedProducts || [],
          dto.eligiblePaymentMethods || [],
          Boolean(dto.newCustomerOnly),
          dto.totalUsageLimit ? Number(dto.totalUsageLimit) : null,
          Number(dto.perCustomerUsageLimit ?? 1),
          dto.startsAt ? new Date(dto.startsAt).toISOString() : null,
          dto.endsAt ? new Date(dto.endsAt).toISOString() : null,
        ],
      );

      await this.redisService.del('promotions:active');
      return this.mapDbPromotion(res.rows[0]);
    } catch (err) {
      if (err.message?.includes('duplicate key') || err.message?.includes('promotions_code_key')) {
        throw new BadRequestException(`A promotion with code "${cleanCode}" already exists.`);
      }
      this.logger.error(`Failed to insert promotion: ${err.message}`);
      throw new BadRequestException('Could not save changes. Check the values and try again.');
    }
  }

  async updatePromotion(id: string, dto: UpdatePromotionDto): Promise<PromotionItem> {
    if (!this.supabaseService.isPgConnected()) {
      throw new BadRequestException('Database connection required.');
    }

    const cleanCode = dto.code !== undefined ? (dto.code ? dto.code.trim().toUpperCase() : null) : undefined;

    try {
      const res = await this.supabaseService.query<any>(
        `UPDATE promotions SET
           name = COALESCE($1, name),
           description = COALESCE($2, description),
           code = COALESCE($3, code),
           promo_type = COALESCE($4, promo_type),
           is_automatic = COALESCE($5, is_automatic),
           is_active = COALESCE($6, is_active),
           priority = COALESCE($7, priority),
           is_stackable = COALESCE($8, is_stackable),
           min_cart_value = COALESCE($9, min_cart_value),
           min_quantity = COALESCE($10, min_quantity),
           max_discount_amount = COALESCE($11, max_discount_amount),
           discount_percentage = COALESCE($12, discount_percentage),
           discount_amount = COALESCE($13, discount_amount),
           bxgy_buy_qty = COALESCE($14, bxgy_buy_qty),
           bxgy_get_qty = COALESCE($15, bxgy_get_qty),
           bxgy_discount_percentage = COALESCE($16, bxgy_discount_percentage),
           eligible_categories = COALESCE($17, eligible_categories),
           eligible_products = COALESCE($18, eligible_products),
           excluded_products = COALESCE($19, excluded_products),
           eligible_payment_methods = COALESCE($20, eligible_payment_methods),
           new_customer_only = COALESCE($21, new_customer_only),
           total_usage_limit = COALESCE($22, total_usage_limit),
           per_customer_usage_limit = COALESCE($23, per_customer_usage_limit),
           starts_at = COALESCE($24, starts_at),
           ends_at = COALESCE($25, ends_at),
           updated_at = NOW()
         WHERE id::text = $26
         RETURNING 
           id, name, description, code, promo_type as "promoType",
           is_automatic as "isAutomatic", is_active as "isActive", priority,
           is_stackable as "isStackable", min_cart_value as "minCartValue",
           min_quantity as "minQuantity", max_discount_amount as "maxDiscountAmount",
           discount_percentage as "discountPercentage", discount_amount as "discountAmount",
           bxgy_buy_qty as "bxgyBuyQty", bxgy_get_qty as "bxgyGetQty",
           bxgy_discount_percentage as "bxgyDiscountPercentage",
           eligible_categories as "eligibleCategories", eligible_products as "eligibleProducts",
           excluded_products as "excludedProducts", eligible_payment_methods as "eligiblePaymentMethods",
           new_customer_only as "newCustomerOnly", total_usage_limit as "totalUsageLimit",
           per_customer_usage_limit as "perCustomerUsageLimit", current_usage_count as "currentUsageCount",
           starts_at as "startsAt", ends_at as "endsAt",
           created_at as "createdAt", updated_at as "updatedAt"`,
        [
          dto.name,
          dto.description,
          cleanCode,
          dto.promoType,
          dto.isAutomatic,
          dto.isActive,
          dto.priority,
          dto.isStackable,
          dto.minCartValue,
          dto.minQuantity,
          dto.maxDiscountAmount,
          dto.discountPercentage,
          dto.discountAmount,
          dto.bxgyBuyQty,
          dto.bxgyGetQty,
          dto.bxgyDiscountPercentage,
          dto.eligibleCategories,
          dto.eligibleProducts,
          dto.excludedProducts,
          dto.eligiblePaymentMethods,
          dto.newCustomerOnly,
          dto.totalUsageLimit,
          dto.perCustomerUsageLimit,
          dto.startsAt ? new Date(dto.startsAt).toISOString() : null,
          dto.endsAt ? new Date(dto.endsAt).toISOString() : null,
          id,
        ],
      );

      if (res.rows.length === 0) {
        throw new NotFoundException(`Promotion "${id}" not found.`);
      }

      await this.redisService.del('promotions:active');
      return this.mapDbPromotion(res.rows[0]);
    } catch (err) {
      this.logger.error(`Could not update promotion: ${err.message}`);
      if (err?.status && err.status < 500) throw err;
      throw new BadRequestException('Could not update the promotion. Check the values and try again.');
    }
  }

  async deletePromotion(id: string): Promise<{ success: boolean; message: string }> {
    if (this.supabaseService.isPgConnected()) {
      await this.supabaseService.query(`DELETE FROM promotions WHERE id::text = $1`, [id]);
    }
    await this.redisService.del('promotions:active');
    return { success: true, message: 'Promotion deleted successfully.' };
  }

  async getPromotionRedemptions(promotionId: string, limit = 50) {
    if (!this.supabaseService.isPgConnected()) return [];

    const res = await this.supabaseService.query<any>(
      `SELECT 
         r.id, r.order_id as "orderId", r.customer_email as "customerEmail",
         r.customer_phone as "customerPhone", r.discount_amount as "discountAmount",
         r.redeemed_at as "redeemedAt"
       FROM coupon_redemptions r
       WHERE r.promotion_id::text = $1
       ORDER BY r.redeemed_at DESC
       LIMIT $2`,
      [promotionId, limit],
    );

    return res.rows;
  }

  async recordRedemption(
    promotionId: string,
    orderId: string,
    customerEmail: string,
    customerPhone: string | undefined,
    discountAmount: number,
  ) {
    if (!this.supabaseService.isPgConnected()) return;

    try {
      await this.supabaseService.query(
        `INSERT INTO coupon_redemptions (promotion_id, order_id, customer_email, customer_phone, discount_amount)
         VALUES ($1, $2, $3, $4, $5)`,
        [promotionId, orderId, customerEmail.toLowerCase().trim(), customerPhone || null, discountAmount],
      );

      await this.supabaseService.query(
        `UPDATE promotions SET current_usage_count = current_usage_count + 1 WHERE id::text = $1`,
        [promotionId],
      );

      await this.redisService.del('promotions:active');
    } catch (err) {
      this.logger.warn(`Could not record coupon redemption: ${err.message}`);
    }
  }

  /* =========================================================================
     CORE CENTRALIZED PROMOTION CALCULATION ENGINE
  ========================================================================= */

  async evaluatePromotions(context: CartEvaluationContext): Promise<PromotionEvaluationResult> {
    const items = context.items || [];
    const subtotal = items.reduce((sum, it) => sum + Number(it.price) * Math.max(1, it.quantity), 0);
    const totalQuantity = items.reduce((sum, it) => sum + Math.max(1, it.quantity), 0);

    const activePromos = await this.getActivePromotions();
    const appliedPromotions: AppliedPromotion[] = [];
    let couponApplied: PromotionEvaluationResult['couponApplied'] = null;
    let couponError: string | undefined = undefined;

    const candidatePromos: PromotionItem[] = [];

    // 1. Check coupon code if provided
    if (context.couponCode) {
      const code = context.couponCode.trim().toUpperCase();
      const matchedPromo = activePromos.find((p) => p.code && p.code.toUpperCase() === code);
      if (!matchedPromo) {
        couponError = `Invalid or expired coupon code "${context.couponCode}".`;
      } else {
        candidatePromos.push(matchedPromo);
      }
    }

    // 2. Add automatic promotions
    const automaticPromos = activePromos.filter((p) => p.isAutomatic);
    for (const autoP of automaticPromos) {
      if (!candidatePromos.some((c) => c.id === autoP.id)) {
        candidatePromos.push(autoP);
      }
    }

    // Sort candidate promotions: highest priority first, then highest potential discount
    candidatePromos.sort((a, b) => b.priority - a.priority);

    // 3. Evaluate each promotion against cart criteria
    for (const promo of candidatePromos) {
      // Check minimum cart value
      if (promo.minCartValue > 0 && subtotal < promo.minCartValue) {
        if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
          couponError = `Coupon ${promo.code} requires a minimum cart value of ₹${promo.minCartValue}.`;
        }
        continue;
      }

      // Check minimum items quantity
      if (promo.minQuantity > 0 && totalQuantity < promo.minQuantity) {
        if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
          couponError = `Coupon ${promo.code} requires at least ${promo.minQuantity} items in cart.`;
        }
        continue;
      }

      // Check payment method requirement
      if (
        Array.isArray(promo.eligiblePaymentMethods) &&
        promo.eligiblePaymentMethods.length > 0 &&
        context.paymentMethod
      ) {
        const isPaymentEligible = promo.eligiblePaymentMethods.includes(context.paymentMethod);
        if (!isPaymentEligible) {
          if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
            couponError = `${promo.code} is only valid for ${promo.eligiblePaymentMethods.join(', ').toUpperCase()} payments.`;
          }
          continue;
        }
      }

      // Check new customer restriction
      if (promo.newCustomerOnly && (context.customerEmail || context.customerPhone)) {
        const isNew = await this.isFirstTimeCustomer(context.customerEmail, context.customerPhone);
        if (!isNew) {
          if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
            couponError = `${promo.code} is valid for first-time customers only.`;
          }
          continue;
        }
      }

      // Check per-customer usage limit
      if (promo.perCustomerUsageLimit > 0 && (context.customerEmail || context.customerPhone)) {
        const usageCount = await this.getCustomerRedemptionCount(promo.id, context.customerEmail, context.customerPhone);
        if (usageCount >= promo.perCustomerUsageLimit) {
          if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
            couponError = `You have already redeemed coupon ${promo.code} the maximum allowed times.`;
          }
          continue;
        }
      }

      // Calculate discount amount for this promotion
      const discount = this.calculatePromotionDiscount(promo, items, subtotal, totalQuantity);

      if (discount > 0) {
        const applied: AppliedPromotion = {
          id: promo.id,
          name: promo.name,
          code: promo.code,
          promoType: promo.promoType,
          discountAmount: discount,
          description: promo.description || `${promo.name} discount applied`,
        };

        appliedPromotions.push(applied);

        if (promo.code && promo.code.toUpperCase() === context.couponCode?.trim().toUpperCase()) {
          couponApplied = {
            code: promo.code,
            description: promo.description || promo.name,
            discountAmount: discount,
          };
          couponError = undefined; // Cleared on valid application
        }

        // If this promotion is not stackable, stop evaluating further non-stackable promotions
        if (!promo.isStackable) {
          break;
        }
      }
    }

    const totalDiscount = Math.min(
      subtotal,
      appliedPromotions.reduce((sum, p) => sum + p.discountAmount, 0),
    );

    return {
      totalDiscount,
      appliedPromotions,
      couponApplied,
      couponError,
    };
  }

  /* =========================================================================
     DISCOUNT CALCULATION RULES (12 PROMOTION TYPES)
  ========================================================================= */

  private calculatePromotionDiscount(
    promo: PromotionItem,
    items: CartEvaluationItem[],
    subtotal: number,
    totalQuantity: number,
  ): number {
    let discount = 0;

    switch (promo.promoType) {
      case 'percentage': {
        // Percentage discount across all or filtered items
        const eligibleItems = this.getEligibleItems(promo, items);
        const eligibleSubtotal = eligibleItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
        discount = Math.round(eligibleSubtotal * ((promo.discountPercentage || 0) / 100));
        if (promo.maxDiscountAmount && promo.maxDiscountAmount > 0) {
          discount = Math.min(discount, promo.maxDiscountAmount);
        }
        break;
      }

      case 'fixed_amount': {
        // Flat discount amount
        discount = promo.discountAmount || 0;
        break;
      }

      case 'cart_value': {
        // Cart value tiered discount
        if (subtotal >= promo.minCartValue) {
          if (promo.discountAmount) {
            discount = promo.discountAmount;
          } else if (promo.discountPercentage) {
            discount = Math.round(subtotal * (promo.discountPercentage / 100));
            if (promo.maxDiscountAmount) discount = Math.min(discount, promo.maxDiscountAmount);
          }
        }
        break;
      }

      case 'bxgy':
      case 'buy_x_get_y': {
        // Buy X Get Y promotion (e.g. Buy 3 Get 1 Free)
        const buyQty = promo.bxgyBuyQty || 3;
        const getQty = promo.bxgyGetQty || 1;
        const bundleSize = buyQty + getQty;

        const eligibleItems = this.getEligibleItems(promo, items);
        const eligibleUnits: number[] = [];

        // Expand into individual unit prices
        for (const item of eligibleItems) {
          for (let i = 0; i < item.quantity; i++) {
            eligibleUnits.push(item.price);
          }
        }

        if (eligibleUnits.length >= bundleSize) {
          // Sort ascending so the cheapest items get discounted
          eligibleUnits.sort((a, b) => a - b);
          const bundleCount = Math.floor(eligibleUnits.length / bundleSize);
          const freeUnitsCount = bundleCount * getQty;
          const discountedUnits = eligibleUnits.slice(0, freeUnitsCount);

          const pct = (promo.bxgyDiscountPercentage || 100) / 100;
          discount = Math.round(discountedUnits.reduce((sum, p) => sum + p * pct, 0));
        }
        break;
      }

      case 'quantity_tier': {
        // Quantity-based discount (e.g. Buy 3 receive 15% off)
        if (totalQuantity >= promo.minQuantity) {
          if (promo.discountPercentage) {
            discount = Math.round(subtotal * (promo.discountPercentage / 100));
          } else if (promo.discountAmount) {
            discount = promo.discountAmount;
          }
        }
        break;
      }

      case 'category_discount': {
        // Category specific discount
        const eligibleItems = this.getEligibleItems(promo, items);
        const categorySum = eligibleItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
        discount = Math.round(categorySum * ((promo.discountPercentage || 0) / 100));
        if (promo.maxDiscountAmount) discount = Math.min(discount, promo.maxDiscountAmount);
        break;
      }

      case 'product_discount': {
        // Product specific discount
        const eligibleItems = this.getEligibleItems(promo, items);
        const prodSum = eligibleItems.reduce((sum, it) => sum + it.price * it.quantity, 0);
        discount = Math.round(prodSum * ((promo.discountPercentage || 0) / 100));
        if (promo.maxDiscountAmount) discount = Math.min(discount, promo.maxDiscountAmount);
        break;
      }

      case 'first_order': {
        // First order bonus discount
        if (promo.discountAmount) {
          discount = promo.discountAmount;
        } else if (promo.discountPercentage) {
          discount = Math.round(subtotal * (promo.discountPercentage / 100));
        }
        break;
      }

      case 'payment_method': {
        // Online / UPI payment discount
        if (promo.discountPercentage) {
          discount = Math.round(subtotal * (promo.discountPercentage / 100));
          if (promo.maxDiscountAmount) discount = Math.min(discount, promo.maxDiscountAmount);
        } else if (promo.discountAmount) {
          discount = promo.discountAmount;
        }
        break;
      }

      default:
        discount = promo.discountAmount || 0;
        break;
    }

    return Math.max(0, discount);
  }

  private getEligibleItems(promo: PromotionItem, items: CartEvaluationItem[]): CartEvaluationItem[] {
    let list = [...items];

    // Excluded products check
    if (Array.isArray(promo.excludedProducts) && promo.excludedProducts.length > 0) {
      list = list.filter(
        (it) =>
          !promo.excludedProducts.includes(it.productId) &&
          !promo.excludedProducts.includes(it.handle),
      );
    }

    // Eligible categories check
    if (Array.isArray(promo.eligibleCategories) && promo.eligibleCategories.length > 0) {
      list = list.filter((it) => promo.eligibleCategories.includes(it.category));
    }

    // Eligible products check
    if (Array.isArray(promo.eligibleProducts) && promo.eligibleProducts.length > 0) {
      list = list.filter(
        (it) =>
          promo.eligibleProducts.includes(it.productId) ||
          promo.eligibleProducts.includes(it.handle),
      );
    }

    return list;
  }

  private async isFirstTimeCustomer(email?: string, phone?: string): Promise<boolean> {
    if (!this.supabaseService.isPgConnected()) return true;

    try {
      const conditions: string[] = [];
      const params: any[] = [];

      const cleanEmail = email?.toLowerCase().trim();
      if (cleanEmail) {
        params.push(cleanEmail);
        conditions.push(`LOWER(customer_email) = $${params.length}`);
      }

      const cleanPhone = phone?.replace(/\D/g, '').slice(-10);
      if (cleanPhone) {
        params.push(`%${cleanPhone}`);
        conditions.push(`customer_phone LIKE $${params.length}`);
      }

      if (conditions.length === 0) return true;

      const res = await this.supabaseService.query<{ count: string }>(
        `SELECT COUNT(*) as count FROM orders WHERE (${conditions.join(' OR ')}) AND payment_status IN ('paid', 'pending', 'cod_pending')`,
        params,
      );
      return Number(res.rows[0]?.count || 0) === 0;
    } catch {
      return true;
    }
  }

  private async getCustomerRedemptionCount(promotionId: string, email?: string, phone?: string): Promise<number> {
    if (!this.supabaseService.isPgConnected()) return 0;

    try {
      const conditions: string[] = [];
      const params: any[] = [promotionId];

      const cleanEmail = email?.toLowerCase().trim();
      if (cleanEmail) {
        params.push(cleanEmail);
        conditions.push(`LOWER(customer_email) = $${params.length}`);
      }

      const cleanPhone = phone?.replace(/\D/g, '').slice(-10);
      if (cleanPhone) {
        params.push(`%${cleanPhone}`);
        conditions.push(`customer_phone LIKE $${params.length}`);
      }

      if (conditions.length === 1) return 0; // only promotionId in params

      const res = await this.supabaseService.query<{ count: string }>(
        `SELECT COUNT(*) as count FROM coupon_redemptions WHERE promotion_id::text = $1 AND (${conditions.join(' OR ')})`,
        params,
      );
      return Number(res.rows[0]?.count || 0);
    } catch {
      return 0;
    }
  }

  private mapDbPromotion(row: any): PromotionItem {
    return {
      id: row.id,
      name: row.name,
      description: row.description || '',
      code: row.code || undefined,
      promoType: row.promoType || 'percentage',
      isAutomatic: Boolean(row.isAutomatic),
      isActive: Boolean(row.isActive),
      priority: Number(row.priority || 10),
      isStackable: Boolean(row.isStackable),
      minCartValue: Number(row.minCartValue || 0),
      minQuantity: Number(row.minQuantity || 0),
      maxDiscountAmount: row.maxDiscountAmount ? Number(row.maxDiscountAmount) : undefined,
      discountPercentage: row.discountPercentage ? Number(row.discountPercentage) : undefined,
      discountAmount: row.discountAmount ? Number(row.discountAmount) : undefined,
      bxgyBuyQty: Number(row.bxgyBuyQty || 0),
      bxgyGetQty: Number(row.bxgyGetQty || 0),
      bxgyDiscountPercentage: Number(row.bxgyDiscountPercentage || 100),
      eligibleCategories: Array.isArray(row.eligibleCategories) ? row.eligibleCategories : [],
      eligibleProducts: Array.isArray(row.eligibleProducts) ? row.eligibleProducts : [],
      excludedProducts: Array.isArray(row.excludedProducts) ? row.excludedProducts : [],
      eligiblePaymentMethods: Array.isArray(row.eligiblePaymentMethods) ? row.eligiblePaymentMethods : [],
      newCustomerOnly: Boolean(row.newCustomerOnly),
      totalUsageLimit: row.totalUsageLimit ? Number(row.totalUsageLimit) : undefined,
      perCustomerUsageLimit: Number(row.perCustomerUsageLimit || 1),
      currentUsageCount: Number(row.currentUsageCount || 0),
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private getFallbackPromotions(): PromotionItem[] {
    return [
      {
        id: 'fb-dss10',
        name: 'DSS10 Instant 10% Off',
        description: '10% instant discount up to ₹500 across all apparel',
        code: 'DSS10',
        promoType: 'percentage',
        isAutomatic: false,
        isActive: true,
        priority: 10,
        isStackable: false,
        minCartValue: 0,
        minQuantity: 0,
        maxDiscountAmount: 500,
        discountPercentage: 10,
        bxgyBuyQty: 0,
        bxgyGetQty: 0,
        bxgyDiscountPercentage: 100,
        eligibleCategories: [],
        eligibleProducts: [],
        excludedProducts: [],
        eligiblePaymentMethods: [],
        newCustomerOnly: false,
        perCustomerUsageLimit: 5,
        currentUsageCount: 0,
      },
      {
        id: 'fb-prepaid10',
        name: 'PREPAID10 Online Discount',
        description: 'Extra 10% discount on online payments',
        code: 'PREPAID10',
        promoType: 'payment_method',
        isAutomatic: false,
        isActive: true,
        priority: 20,
        isStackable: false,
        minCartValue: 0,
        minQuantity: 0,
        maxDiscountAmount: 300,
        discountPercentage: 10,
        bxgyBuyQty: 0,
        bxgyGetQty: 0,
        bxgyDiscountPercentage: 100,
        eligibleCategories: [],
        eligibleProducts: [],
        excludedProducts: [],
        eligiblePaymentMethods: ['razorpay'],
        newCustomerOnly: false,
        perCustomerUsageLimit: 3,
        currentUsageCount: 0,
      },
      {
        id: 'fb-combo100',
        name: 'COMBO100 Flat ₹100 Off',
        description: 'Flat ₹100 discount on cart value ₹999 or more',
        code: 'COMBO100',
        promoType: 'cart_value',
        isAutomatic: false,
        isActive: true,
        priority: 15,
        isStackable: false,
        minCartValue: 999,
        minQuantity: 0,
        discountAmount: 100,
        bxgyBuyQty: 0,
        bxgyGetQty: 0,
        bxgyDiscountPercentage: 100,
        eligibleCategories: [],
        eligibleProducts: [],
        excludedProducts: [],
        eligiblePaymentMethods: [],
        newCustomerOnly: false,
        perCustomerUsageLimit: 2,
        currentUsageCount: 0,
      },
    ];
  }
}
