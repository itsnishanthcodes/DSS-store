import { IsNotEmpty, IsString } from 'class-validator';

export class TrackLookupDto {
  @IsString()
  @IsNotEmpty()
  orderNumber: string;

  @IsString()
  @IsNotEmpty()
  phone: string;
}
