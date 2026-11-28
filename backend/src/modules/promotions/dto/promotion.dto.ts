import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export type PromotionType =
  | 'percentage'
  | 'fixed_amount'
  | 'bxgy'
  | 'quantity_tier'
  | 'cart_value'
  | 'category_discount'
  | 'product_discount'
  | 'first_order'
  | 'payment_method';

export class CreatePromotionDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsString()
  @IsNotEmpty()
  promoType: PromotionType;

  @IsOptional()
  @IsBoolean()
  isAutomatic?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsNumber()
  priority?: number = 10;

  @IsOptional()
  @IsBoolean()
  isStackable?: boolean = false;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minCartValue?: number = 0;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minQuantity?: number = 0;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyBuyQty?: number = 0;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyGetQty?: number = 0;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyDiscountPercentage?: number = 100;

  @IsOptional()
  @IsArray()
  eligibleCategories?: string[];

  @IsOptional()
  @IsArray()
  eligibleProducts?: string[];

  @IsOptional()
  @IsArray()
  excludedProducts?: string[];

  @IsOptional()
  @IsArray()
  eligiblePaymentMethods?: string[];

  @IsOptional()
  @IsBoolean()
  newCustomerOnly?: boolean = false;

  @IsOptional()
  @IsNumber()
  @Min(1)
  totalUsageLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  perCustomerUsageLimit?: number = 1;

  @IsOptional()
  @IsString()
  startsAt?: string;

  @IsOptional()
  @IsString()
  endsAt?: string;
}

export class UpdatePromotionDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  promoType?: PromotionType;

  @IsOptional()
  @IsBoolean()
  isAutomatic?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  priority?: number;

  @IsOptional()
  @IsBoolean()
  isStackable?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minCartValue?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minQuantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountPercentage?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyBuyQty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyGetQty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  bxgyDiscountPercentage?: number;

  @IsOptional()
  @IsArray()
  eligibleCategories?: string[];

  @IsOptional()
  @IsArray()
  eligibleProducts?: string[];

  @IsOptional()
  @IsArray()
  excludedProducts?: string[];

  @IsOptional()
  @IsArray()
  eligiblePaymentMethods?: string[];

  @IsOptional()
  @IsBoolean()
  newCustomerOnly?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  totalUsageLimit?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  perCustomerUsageLimit?: number;

  @IsOptional()
  @IsString()
  startsAt?: string;

  @IsOptional()
  @IsString()
  endsAt?: string;
}
