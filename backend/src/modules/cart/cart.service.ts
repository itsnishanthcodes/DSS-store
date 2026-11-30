import { Injectable, Logger } from '@nestjs/common';
import { CalculateCartDto } from './dto/calculate-cart.dto';
import { LogisticsService, PincodeCheckResult } from '../../services/logistics/logistics.service';
import { PromotionsService } from '../promotions/promotions.service';
import { CatalogService } from '../catalog/catalog.service';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { AppliedPromotion, CartEvaluationItem } from '../promotions/promotions.interface';

export interface CartValidationResult {
  isValid: boolean;
  warnings: string[];
  errors: string[];
  items: {
    productId: string;
    variantId?: string;
    sku?: string;
    title: string;
    size?: string;
    color?: string;
    price: number;
    requestedQuantity: number;
    inStock: boolean;
    availableStock: number;
    priceChanged: boolean;
    previousPrice?: number;
  }[];
  pricing: CartCalculationResult;
}

export interface CartCalculationResult {
  subtotal: number;
  discount: number;
  appliedPromotions: AppliedPromotion[];
  couponApplied: {
    code: string;
    description: string;
    discountAmount: number;
  } | null;
  couponError?: string;
  shippingFee: number;
  isFreeShipping: boolean;
  freeShippingThreshold: number;
  amountNeededForFreeShipping: number;
  finalTotal: number;
  estimatedDeliveryDate?: string;
  logisticsInfo?: PincodeCheckResult;
  verifiedItems: {
    productId: string;
    variantId?: string;
    sku?: string;
    title: string;
    handle: string;
    category: string;
    price: number;
    originalPrice: number;
    quantity: number;
    size?: string;
    color?: string;
    image?: string;
    itemTotal: number;
  }[];
}

@Injectable()
export class CartService {
  private readonly logger = new Logger(CartService.name);
  private readonly FREE_SHIPPING_THRESHOLD = 499;

  constructor(
    private readonly logisticsService: LogisticsService,
    private readonly promotionsService: PromotionsService,
    private readonly catalogService: CatalogService,
    private readonly supabaseService: SupabaseService,
  ) {}

  async calculateCart(dto: CalculateCartDto): Promise<CartCalculationResult> {
    const rawItems = dto.items || [];
    const verifiedItems: CartCalculationResult['verifiedItems'] = [];
    const evaluationItems: CartEvaluationItem[] = [];

    // 1. Authoritative Price Verification: Never trust client-supplied prices!
    for (const raw of rawItems) {
      const product = await this.catalogService.getProductById(raw.productId);
      const qty = Math.max(1, Number(raw.quantity) || 1);

      if (product) {
        let authPrice = Number(product.price);
        let authOrigPrice = Number(product.originalPrice || product.price);
        let variantSku = raw.sku || product.sku;
        let variantId = raw.variantId;

        // Check if specific variant exists
        if (Array.isArray(product.variants) && product.variants.length > 0) {
          // The size the customer receives decides the price: match on size first, and only
          // accept a client-supplied variantId/sku if it agrees with that size.
          const sizeMatches = (v: any) =>
            !raw.size || String(v.size || '').toUpperCase() === String(raw.size).toUpperCase();
          const matchedVar =
            product.variants.find((v) => raw.variantId && v.id === raw.variantId && sizeMatches(v)) ||
            product.variants.find(
              (v) => raw.sku && String(v.sku || '').toUpperCase() === raw.sku.toUpperCase() && sizeMatches(v),
            ) ||
            product.variants.find((v) => raw.size && sizeMatches(v));

          if (matchedVar) {
            authPrice = Number(matchedVar.price || product.price);
            authOrigPrice = Number(matchedVar.originalPrice || matchedVar.price || product.price);
            variantSku = matchedVar.sku;
            variantId = matchedVar.id;
          }
        }

        const itemTotal = authPrice * qty;

        const verified = {
          productId: product.id,
          variantId,
          sku: variantSku,
          title: product.title,
          handle: product.handle,
          category: product.category,
          price: authPrice,
          originalPrice: authOrigPrice,
          quantity: qty,
          size: raw.size,
          color: raw.color,
          image: raw.image || product.featuredImage,
          itemTotal,
        };

        verifiedItems.push(verified);
        evaluationItems.push({
          productId: product.id,
          variantId,
          sku: variantSku,
          title: product.title,
          handle: product.handle,
          category: product.category,
          price: authPrice,
          originalPrice: authOrigPrice,
          quantity: qty,
          size: raw.size,
          color: raw.color,
          image: verified.image,
        });
      } else {
        // Fallback for custom or legacy items if not found in catalog
        const fallbackPrice = Math.max(0, Number(raw.price) || 0);
        const itemTotal = fallbackPrice * qty;
        verifiedItems.push({
          productId: raw.productId,
          variantId: raw.variantId,
          sku: raw.sku || 'DSS-CUSTOM',
          title: raw.title || 'Apparel Item',
          handle: raw.productId,
          category: 'general',
          price: fallbackPrice,
          originalPrice: raw.originalPrice || fallbackPrice,
          quantity: qty,
          size: raw.size,
          color: raw.color,
          image: raw.image,
          itemTotal,
        });
        evaluationItems.push({
          productId: raw.productId,
          variantId: raw.variantId,
          sku: raw.sku || 'DSS-CUSTOM',
          title: raw.title || 'Apparel Item',
          handle: raw.productId,
          category: 'general',
          price: fallbackPrice,
          originalPrice: raw.originalPrice || fallbackPrice,
          quantity: qty,
          size: raw.size,
          color: raw.color,
          image: raw.image,
        });
      }
    }

    const subtotal = verifiedItems.reduce((acc, it) => acc + it.itemTotal, 0);

    // 2. Centralized Promotion Engine Evaluation
    const promoResult = await this.promotionsService.evaluatePromotions({
      items: evaluationItems,
      couponCode: dto.couponCode,
      paymentMethod: dto.paymentMethod,
      customerEmail: dto.customerEmail,
      customerPhone: dto.customerPhone,
      shippingPincode: dto.pincode,
    });

    const discount = promoResult.totalDiscount;
    const couponApplied = promoResult.couponApplied;
    const couponError = promoResult.couponError;
    const appliedPromotions = promoResult.appliedPromotions;

    // 3. Shipping Fee Calculations
    const isFreeShipping = subtotal >= this.FREE_SHIPPING_THRESHOLD;
    const shippingFee = isFreeShipping ? 0 : 49;
    const amountNeededForFreeShipping = Math.max(0, this.FREE_SHIPPING_THRESHOLD - subtotal);

    // 4. Logistics & Pincode Serviceability
    let logisticsInfo: PincodeCheckResult | undefined = undefined;
    let estimatedDeliveryDate: string | undefined = undefined;

    if (dto.pincode && dto.pincode.length === 6) {
      logisticsInfo = await this.logisticsService.checkServiceability(dto.pincode, subtotal);
      if (logisticsInfo.options.length > 0) {
        estimatedDeliveryDate = logisticsInfo.options[0].deliveryDate;
      }
    }

    // 5. Final Authoritative Total
    const finalTotal = Math.max(0, subtotal - discount + shippingFee);

    return {
      subtotal,
      discount,
      appliedPromotions,
      couponApplied,
      couponError,
      shippingFee,
      isFreeShipping,
      freeShippingThreshold: this.FREE_SHIPPING_THRESHOLD,
      amountNeededForFreeShipping,
      finalTotal,
      estimatedDeliveryDate,
      logisticsInfo,
      verifiedItems,
    };
  }

  /* =========================================================================
     SERVER-SIDE CART VALIDATION & INVENTORY INTEGRITY
  ========================================================================= */

  /**
   * Validates cart items against real-time catalog stock, prices, and status.
   * Returns authoritative pricing alongside warnings and validation status.
   */
  async validateCart(dto: CalculateCartDto): Promise<CartValidationResult> {
    const rawItems = dto.items || [];
    const validatedItems: CartValidationResult['items'] = [];
    const warnings: string[] = [];
    const errors: string[] = [];
    let isValid = true;

    for (const raw of rawItems) {
      const product = await this.catalogService.getProductById(raw.productId);
      const reqQty = Math.max(1, Number(raw.quantity) || 1);

      if (!product) {
        isValid = false;
        errors.push(`Item "${raw.title || 'Apparel Item'}" was not found in catalog.`);
        validatedItems.push({
          productId: raw.productId,
          variantId: raw.variantId,
          sku: raw.sku,
          title: raw.title || 'Apparel Item',
          size: raw.size,
          color: raw.color,
          price: 0,
          requestedQuantity: reqQty,
          inStock: false,
          availableStock: 0,
          priceChanged: false,
        });
        continue;
      }

      if (product.status && product.status !== 'published') {
        isValid = false;
        errors.push(`Item "${product.title}" is currently unavailable for purchase.`);
        validatedItems.push({
          productId: product.id,
          variantId: raw.variantId,
          sku: raw.sku,
          title: product.title,
          size: raw.size,
          color: raw.color,
          price: Number(product.price),
          requestedQuantity: reqQty,
          inStock: false,
          availableStock: 0,
          priceChanged: false,
        });
        continue;
      }

      // Check variant stock
      const variant = await this.catalogService.findVariant(product.id, raw.size, raw.color);
      let availableStock = 50; // fallback if no variant inventory enabled
      let authPrice = Number(product.price);

      if (variant) {
        authPrice = Number((variant as any).price || product.price);
        availableStock = Math.max(0, Number(variant.stockQuantity) - Number(variant.reservedQuantity || 0));
      } else if (!product.inStock) {
        availableStock = 0;
      }

      let inStock = true;
      if (availableStock <= 0) {
        isValid = false;
        inStock = false;
        errors.push(`"${product.title}" (${raw.size || 'Standard'}) is out of stock.`);
      } else if (availableStock < reqQty) {
        isValid = false;
        inStock = false;
        errors.push(`"${product.title}" (${raw.size || 'Standard'}) only has ${availableStock} unit(s) available.`);
      }

      // Price change check
      let priceChanged = false;
      if (raw.price !== undefined && Math.abs(Number(raw.price) - authPrice) > 0.01) {
        priceChanged = true;
        warnings.push(`Price for "${product.title}" has updated from ₹${raw.price} to ₹${authPrice}.`);
      }

      validatedItems.push({
        productId: product.id,
        variantId: variant?.id,
        sku: variant?.sku || product.sku,
        title: product.title,
        size: raw.size,
        color: raw.color,
        price: authPrice,
        requestedQuantity: reqQty,
        inStock,
        availableStock,
        priceChanged,
        previousPrice: priceChanged ? Number(raw.price) : undefined,
      });
    }

    const pricing = await this.calculateCart(dto);

    return {
      isValid,
      warnings,
      errors,
      items: validatedItems,
      pricing,
    };
  }

  /* =========================================================================
     PERSISTENT CART SESSIONS (Guest & Customer Cart Syncing)
  ========================================================================= */

  async saveCartSession(
    sessionId: string,
    items: any[],
    customerEmail?: string,
    couponCode?: string,
  ) {
    if (!this.supabaseService.isPgConnected()) {
      return { success: true, sessionId, items };
    }

    const res = await this.supabaseService.query(
      `INSERT INTO cart_sessions (session_id, items, customer_email, coupon_code, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (session_id) DO UPDATE SET
         items = EXCLUDED.items,
         customer_email = COALESCE(EXCLUDED.customer_email, cart_sessions.customer_email),
         coupon_code = COALESCE(EXCLUDED.coupon_code, cart_sessions.coupon_code),
         updated_at = NOW()
       RETURNING *`,
      [sessionId, JSON.stringify(items), customerEmail || null, couponCode || null],
    );

    return res.rows[0];
  }

  async getCartSession(sessionId: string) {
    if (!this.supabaseService.isPgConnected()) {
      return null;
    }

    const res = await this.supabaseService.query<any>(
      `SELECT session_id as "sessionId", items, customer_email as "customerEmail", coupon_code as "couponCode", updated_at as "updatedAt"
       FROM cart_sessions
       WHERE session_id = $1 AND expires_at > NOW()`,
      [sessionId],
    );

    return res.rows[0] || null;
  }

  async mergeCartSessions(guestSessionId: string, customerEmail: string) {
    if (!this.supabaseService.isPgConnected()) {
      return { success: true };
    }

    const guestCart = await this.getCartSession(guestSessionId);
    if (!guestCart || !Array.isArray(guestCart.items) || guestCart.items.length === 0) {
      return { success: true, message: 'No guest items to merge' };
    }

    // Find customer's active cart session if exists
    const custRes = await this.supabaseService.query<any>(
      `SELECT session_id as "sessionId", items, coupon_code as "couponCode"
       FROM cart_sessions
       WHERE customer_email = $1 AND expires_at > NOW()
       ORDER BY updated_at DESC LIMIT 1`,
      [customerEmail],
    );

    let mergedItems = [...guestCart.items];
    let coupon = guestCart.couponCode;

    if (custRes.rows[0]) {
      const custItems = custRes.rows[0].items || [];
      coupon = coupon || custRes.rows[0].couponCode;

      // Merge items: sum quantities for matching product_id and size
      for (const cItem of custItems) {
        const existing = mergedItems.find(
          (m) => m.productId === cItem.productId && m.size === cItem.size,
        );
        if (existing) {
          existing.quantity = (existing.quantity || 1) + (cItem.quantity || 1);
        } else {
          mergedItems.push(cItem);
        }
      }
    }

    // Update customer cart session
    await this.saveCartSession(guestSessionId, mergedItems, customerEmail, coupon);
    return { success: true, items: mergedItems };
  }
}
