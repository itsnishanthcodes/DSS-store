export interface PromotionItem {
  id: string;
  name: string;
  description?: string;
  code?: string;
  promoType: string;
  isAutomatic: boolean;
  isActive: boolean;
  priority: number;
  isStackable: boolean;
  minCartValue: number;
  minQuantity: number;
  maxDiscountAmount?: number;
  discountPercentage?: number;
  discountAmount?: number;
  bxgyBuyQty: number;
  bxgyGetQty: number;
  bxgyDiscountPercentage: number;
  eligibleCategories: string[];
  eligibleProducts: string[];
  excludedProducts: string[];
  eligiblePaymentMethods: string[];
  newCustomerOnly: boolean;
  totalUsageLimit?: number;
  perCustomerUsageLimit: number;
  currentUsageCount: number;
  startsAt?: string;
  endsAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartEvaluationItem {
  productId: string;
  variantId?: string;
  sku?: string;
  title: string;
  handle: string;
  category: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  size?: string;
  color?: string;
  image?: string;
}

export interface CartEvaluationContext {
  items: CartEvaluationItem[];
  couponCode?: string;
  paymentMethod?: 'razorpay' | 'cod' | string;
  customerEmail?: string;
  customerPhone?: string;
  shippingPincode?: string;
}

export interface AppliedPromotion {
  id: string;
  name: string;
  code?: string;
  promoType: string;
  discountAmount: number;
  description: string;
}

export interface PromotionEvaluationResult {
  totalDiscount: number;
  appliedPromotions: AppliedPromotion[];
  couponApplied: {
    code: string;
    description: string;
    discountAmount: number;
  } | null;
  couponError?: string;
  eligibleForFreeShipping?: boolean;
}
