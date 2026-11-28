import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class AssignCourierDto {
  @IsEnum(['Shiprocket', 'Delhivery'])
  @IsNotEmpty()
  courier: 'Shiprocket' | 'Delhivery';
}

export class UpdateOrderStatusDto {
  @IsEnum(['created', 'confirmed', 'dispatched', 'delivered', 'cancelled'])
  @IsNotEmpty()
  status: 'created' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
}

export class FulfillOrderDto {
  @IsString()
  @IsNotEmpty()
  orderNumber: string;

  @IsEnum(['Shiprocket', 'Delhivery'])
  @IsOptional()
  courier?: 'Shiprocket' | 'Delhivery';

  @IsNumber()
  @IsOptional()
  weightGrams?: number;

  @IsNumber()
  @IsOptional()
  length?: number;

  @IsNumber()
  @IsOptional()
  breadth?: number;

  @IsNumber()
  @IsOptional()
  height?: number;

  @IsString()
  @IsOptional()
  pickupDate?: string;

  @IsString()
  @IsOptional()
  pickupSlot?: string;
}

export class SchedulePickupDto {
  @IsString()
  @IsNotEmpty()
  pickupDate: string;

  @IsString()
  @IsNotEmpty()
  pickupSlot: string;
}

export class UpdateShipmentStatusDto {
  @IsEnum(['manifested', 'pickup_scheduled', 'in_transit', 'out_for_delivery', 'delivered', 'rto', 'cancelled'])
  @IsNotEmpty()
  status: 'manifested' | 'pickup_scheduled' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'rto' | 'cancelled';
}

