import { Module } from '@nestjs/common';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { LogisticsModule } from '../../services/logistics/logistics.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { CatalogModule } from '../catalog/catalog.module';
import { CustomerModule } from '../customer/customer.module';

@Module({
  imports: [LogisticsModule, PromotionsModule, CatalogModule, CustomerModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
