import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

const VISITOR_ID = /^[A-Za-z0-9-]{16,64}$/;

export class TrackVisitDto {
  @IsOptional()
  @IsString()
  @Matches(VISITOR_ID)
  visitorId?: string;
}

export class TrackCartAddDto {
  @IsOptional()
  @IsString()
  @Matches(VISITOR_ID)
  visitorId?: string;

  @Transform(({ value }) => (value === undefined || value === null ? value : String(value)))
  @IsString()
  @MaxLength(64)
  productId: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  productTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  size?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  quantity?: number;
}
