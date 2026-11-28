import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export const ADMIN_ROLES = [
  'super_admin',
  'operations_manager',
  'catalog_manager',
  'marketing_manager',
  'support_agent',
  'read_only',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

export class CreateAdminUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(12, { message: 'Admin passwords must be at least 12 characters.' })
  @MaxLength(128)
  password: string;

  @IsString()
  @IsOptional()
  fullName?: string;

  @IsIn(ADMIN_ROLES as unknown as string[])
  role: AdminRole;
}

export class UpdateAdminUserDto {
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsIn(ADMIN_ROLES as unknown as string[])
  @IsOptional()
  role?: AdminRole;

  @IsString()
  @MinLength(12, { message: 'Admin passwords must be at least 12 characters.' })
  @MaxLength(128)
  @IsOptional()
  password?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
