import { Module } from '@nestjs/common';
import { AnalyticsController, AdminTrafficController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [AdminModule],
  controllers: [AnalyticsController, AdminTrafficController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
