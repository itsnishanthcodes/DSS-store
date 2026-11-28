import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { OutboxService } from './outbox.service';
import { JobsController } from './jobs.controller';
import { AdminModule } from '../admin/admin.module';
import { RazorpayModule } from '../../services/razorpay/razorpay.module';

@Module({
  imports: [AdminModule, RazorpayModule],
  controllers: [JobsController],
  providers: [JobsService, OutboxService],
  exports: [JobsService, OutboxService],
})
export class JobsModule {}
