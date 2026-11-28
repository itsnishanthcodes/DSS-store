import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminAuthGuard } from './admin-auth.guard';
import { RolesGuard } from './roles.guard';
import { AuditLogService } from './audit-log.service';
import { OrdersModule } from '../orders/orders.module';
import { CatalogModule } from '../catalog/catalog.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { CustomerModule } from '../customer/customer.module';

@Module({
  imports: [OrdersModule, CatalogModule, PromotionsModule, CustomerModule],
  controllers: [AdminController],
  providers: [AdminService, AdminAuthGuard, RolesGuard, AuditLogService],
  exports: [AdminService, AuditLogService, RolesGuard],
})
export class AdminModule {}
