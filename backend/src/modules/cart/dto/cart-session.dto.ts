import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CartItemDto } from './calculate-cart.dto';

export class SaveCartSessionDto {
  @IsString()
  sessionId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items: CartItemDto[];

  @IsOptional()
  @IsString()
  customerEmail?: string;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class MergeCartSessionDto {
  @IsString()
  guestSessionId: string;

  /** Ignored: the email comes from the authenticated customer. Kept for client compatibility. */
  @IsOptional()
  @IsString()
  customerEmail?: string;
}
