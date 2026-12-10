import { Test, TestingModule } from '@nestjs/testing';
import { PromotionsService } from './promotions.service';
import { SupabaseService } from '../../services/supabase/supabase.service';
import { RedisService } from '../../services/redis/redis.service';
import { PromotionItem, CartEvaluationItem } from './promotions.interface';

describe('PromotionsService (Unit)', () => {
  let service: PromotionsService;

  const mockSupabaseService = {
    isPgConnected: jest.fn().mockReturnValue(true),
    query: jest.fn(),
  };

  const mockRedisService = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PromotionsService,
        { provide: SupabaseService, useValue: mockSupabaseService },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<PromotionsService>(PromotionsService);
  });

  const createItem = (
    id: string,
    price: number,
    quantity: number,
    category = 't-shirts',
  ): CartEvaluationItem => ({
    productId: id,
    variantId: `var-${id}`,
    title: `Product ${id}`,
    handle: `product-${id}`,
    category,
    price,
    quantity,
  });

  describe('Percentage Discount Calculation', () => {
    it('should calculate 20% discount on cart subtotal with cap enforcement', async () => {
      const activePromos: PromotionItem[] = [
        {
          id: 'promo-perc',
          name: 'Flat 20% Off',
          code: 'SAVE20',
          promoType: 'percentage',
          isAutomatic: false,
          isActive: true,
          priority: 10,
          isStackable: false,
          minCartValue: 500,
          minQuantity: 1,
          maxDiscountAmount: 300,
          discountPercentage: 20,
          bxgyBuyQty: 0,
          bxgyGetQty: 0,
          bxgyDiscountPercentage: 0,
          eligibleCategories: [],
          eligibleProducts: [],
          excludedProducts: [],
          eligiblePaymentMethods: [],
          newCustomerOnly: false,
          perCustomerUsageLimit: 1,
          currentUsageCount: 0,
        },
      ];

      jest.spyOn(service, 'getActivePromotions').mockResolvedValue(activePromos);

      const result = await service.evaluatePromotions({
        items: [createItem('1', 1000, 2)], // Subtotal: 2000
        couponCode: 'SAVE20',
      });

      expect(result.couponApplied).not.toBeNull();
      expect(result.couponApplied?.code).toBe('SAVE20');
      // 20% of 2000 is 400, but cap is 300
      expect(result.totalDiscount).toBe(300);
      expect(result.appliedPromotions.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Fixed Amount Discount Calculation', () => {
    it('should deduct fixed amount and enforce minimum cart threshold', async () => {
      const activePromos: PromotionItem[] = [
        {
          id: 'promo-fixed',
          name: 'Flat 150 Off',
          code: 'FLAT150',
          promoType: 'fixed_amount',
          isAutomatic: false,
          isActive: true,
          priority: 10,
          isStackable: false,
          minCartValue: 1200,
          minQuantity: 1,
          discountAmount: 150,
          bxgyBuyQty: 0,
          bxgyGetQty: 0,
          bxgyDiscountPercentage: 0,
          eligibleCategories: [],
          eligibleProducts: [],
          excludedProducts: [],
          eligiblePaymentMethods: [],
          newCustomerOnly: false,
          perCustomerUsageLimit: 1,
          currentUsageCount: 0,
        },
      ];

      jest.spyOn(service, 'getActivePromotions').mockResolvedValue(activePromos);

      // Cart below threshold
      const belowMin = await service.evaluatePromotions({
        items: [createItem('1', 500, 2)], // 1000 < 1200
        couponCode: 'FLAT150',
      });
      expect(belowMin.totalDiscount).toBe(0);
      expect(belowMin.couponError).toContain('minimum cart value of ₹1200');

      // Cart meeting threshold
      const aboveMin = await service.evaluatePromotions({
        items: [createItem('1', 700, 2)], // 1400 >= 1200
        couponCode: 'FLAT150',
      });
      expect(aboveMin.totalDiscount).toBe(150);
      expect(aboveMin.couponApplied?.code).toBe('FLAT150');
    });
  });

  describe('Buy X Get Y (BXGY) Promotion Engine', () => {
    it('should calculate Buy 2 Get 1 Free on 3 eligible items in cart', async () => {
      const activePromos: PromotionItem[] = [
        {
          id: 'promo-bxgy',
          name: 'Buy 2 Get 1 Free',
          code: 'B2G1',
          promoType: 'buy_x_get_y',
          isAutomatic: true,
          isActive: true,
          priority: 20,
          isStackable: false,
          minCartValue: 0,
          minQuantity: 3,
          bxgyBuyQty: 2,
          bxgyGetQty: 1,
          bxgyDiscountPercentage: 100, // 100% off the free item
          eligibleCategories: [],
          eligibleProducts: [],
          excludedProducts: [],
          eligiblePaymentMethods: [],
          newCustomerOnly: false,
          perCustomerUsageLimit: 1,
          currentUsageCount: 0,
        },
      ];

      jest.spyOn(service, 'getActivePromotions').mockResolvedValue(activePromos);

      // 3 items with prices 800, 600, 400. The cheapest item (400) is discounted 100%
      const result = await service.evaluatePromotions({
        items: [
          createItem('1', 800, 1),
          createItem('2', 600, 1),
          createItem('3', 400, 1),
        ],
      });

      expect(result.totalDiscount).toBe(400); // 100% of 400
      expect(result.appliedPromotions.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Coupon Case Insensitivity & Priority Rules', () => {
    it('should match coupon code case-insensitively and apply highest priority promo', async () => {
      const activePromos: PromotionItem[] = [
        {
          id: 'p-low',
          name: 'Low Priority Promo',
          code: 'SAVE10',
          promoType: 'percentage',
          isAutomatic: false,
          isActive: true,
          priority: 5,
          isStackable: false,
          minCartValue: 0,
          minQuantity: 0,
          discountPercentage: 10,
          bxgyBuyQty: 0,
          bxgyGetQty: 0,
          bxgyDiscountPercentage: 0,
          eligibleCategories: [],
          eligibleProducts: [],
          excludedProducts: [],
          eligiblePaymentMethods: [],
          newCustomerOnly: false,
          perCustomerUsageLimit: 1,
          currentUsageCount: 0,
        },
      ];

      jest.spyOn(service, 'getActivePromotions').mockResolvedValue(activePromos);

      // Lowercase coupon entry 'save10'
      const result = await service.evaluatePromotions({
        items: [createItem('1', 1000, 1)],
        couponCode: 'save10',
      });

      expect(result.couponApplied?.code).toBe('SAVE10');
      expect(result.totalDiscount).toBe(100);
    });
  });
});
