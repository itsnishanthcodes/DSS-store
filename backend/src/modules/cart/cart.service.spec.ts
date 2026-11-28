import { Test, TestingModule } from '@nestjs/testing';
import { CartService } from './cart.service';
import { CatalogService } from '../catalog/catalog.service';
import { PromotionsService } from '../promotions/promotions.service';
import { LogisticsService } from '../../services/logistics/logistics.service';
import { SupabaseService } from '../../services/supabase/supabase.service';

describe('CartService (Unit)', () => {
  let cartService: CartService;

  const mockProduct = {
    id: 'prod-oversized-tee',
    title: 'Oversized Cotton Tee',
    handle: 'oversized-cotton-tee',
    category: 't-shirts',
    price: 999, // Authoritative DB price
    originalPrice: 1499,
    sku: 'DB-TEE-BLK',
    inStock: true,
    stockQuantity: 50,
    featuredImage: 'https://cdn.example.com/tee.jpg',
    variants: [
      {
        id: 'var-1',
        productId: 'prod-oversized-tee',
        sku: 'DB-TEE-BLK-M',
        size: 'M',
        color: 'Black',
        price: 999,
        originalPrice: 1499,
        stockQuantity: 20,
        reservedQuantity: 0,
        availableStock: 20,
        isActive: true,
      },
    ],
  };

  const mockCatalogService = {
    getProductById: jest.fn().mockImplementation((id: string) => {
      if (id === mockProduct.id) return Promise.resolve(mockProduct);
      return Promise.resolve(null);
    }),
    findVariant: jest.fn().mockResolvedValue({
      id: 'var-1',
      sku: 'DB-TEE-BLK-M',
      stockQuantity: 20,
      reservedQuantity: 0,
    }),
  };

  const mockPromotionsService = {
    evaluatePromotions: jest.fn().mockResolvedValue({
      totalDiscount: 100,
      appliedPromotions: [
        {
          id: 'promo-1',
          name: 'Summer Splash',
          promoType: 'fixed_amount',
          discountAmount: 100,
          description: '₹100 off summer sale',
        },
      ],
      couponApplied: null,
    }),
  };

  const mockLogisticsService = {
    checkServiceability: jest.fn().mockReturnValue({
      serviceable: true,
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      standardDeliveryDays: 3,
      expressDeliveryDays: 1,
      estimatedDeliveryDate: new Date(Date.now() + 3 * 86400000).toISOString(),
      codAvailable: true,
    }),
    calculateShippingCost: jest.fn().mockImplementation((cartSubtotal: number) => {
      // Free shipping over 999
      return cartSubtotal >= 999 ? 0 : 99;
    }),
  };

  const mockSupabaseService = {
    isPgConnected: jest.fn().mockReturnValue(true),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: CatalogService, useValue: mockCatalogService },
        { provide: PromotionsService, useValue: mockPromotionsService },
        { provide: LogisticsService, useValue: mockLogisticsService },
        { provide: SupabaseService, useValue: mockSupabaseService },
      ],
    }).compile();

    cartService = module.get<CartService>(CartService);
  });

  describe('Authoritative Pricing & Subtotal Calculation', () => {
    it('should ignore client-supplied spoofed prices and use authoritative catalog prices', async () => {
      const calculation = await cartService.calculateCart({
        items: [
          {
            productId: 'prod-oversized-tee',
            variantId: 'var-1',
            title: 'Oversized Cotton Tee',
            price: 1, // Malicious client attempts to pass ₹1
            quantity: 2,
            size: 'M',
            color: 'Black',
          },
        ],
      });

      // 2 units * authoritative ₹999 = ₹1998
      expect(calculation.subtotal).toBe(1998);
      expect(calculation.verifiedItems[0].price).toBe(999);
      expect(calculation.verifiedItems[0].itemTotal).toBe(1998);
      // Promotion discount: ₹100
      expect(calculation.discount).toBe(100);
      // Subtotal ₹1998 >= ₹499, so free shipping: 0
      expect(calculation.shippingFee).toBe(0);
      // Final total: 1998 - 100 + 0 = 1898
      expect(calculation.finalTotal).toBe(1898);
    });

    it('should charge shipping fee when cart subtotal is below ₹499 free shipping threshold', async () => {
      const cheapProduct = {
        ...mockProduct,
        id: 'prod-cheap',
        price: 299,
        variants: [{ ...mockProduct.variants[0], price: 299 }],
      };
      mockCatalogService.getProductById.mockResolvedValueOnce(cheapProduct);

      const calculation = await cartService.calculateCart({
        items: [
          {
            productId: 'prod-cheap',
            title: 'Low Price Item',
            price: 299,
            quantity: 1,
          },
        ],
      });

      expect(calculation.subtotal).toBe(299);
      expect(calculation.shippingFee).toBe(49);
      expect(calculation.finalTotal).toBe(299 - 100 + 49); // subtotal - discount + shipping
    });
  });

  describe('Cart Inventory Validation', () => {
    it('should detect when requested quantity exceeds available stock', async () => {
      mockCatalogService.findVariant.mockResolvedValueOnce({
        id: 'var-1',
        sku: 'DB-TEE-BLK-M',
        stockQuantity: 5,
        reservedQuantity: 2, // 5 - 2 = 3 available
      });

      const validation = await cartService.validateCart({
        items: [
          {
            productId: 'prod-oversized-tee',
            variantId: 'var-1',
            title: 'Oversized Cotton Tee',
            price: 999,
            quantity: 10, // Requesting 10 when only 3 available
            size: 'M',
            color: 'Black',
          },
        ],
      });

      expect(validation.isValid).toBe(false);
      expect(validation.errors.length).toBeGreaterThanOrEqual(1);
      expect(validation.errors[0]).toContain('available');
    });
  });
});
