import { Module } from '@nestjs/common';
import { CustomerController } from './customer.controller';
import { CustomerService } from './customer.service';
import { CustomerAuthGuard } from './customer-auth.guard';
import { SupabaseModule } from '../../services/supabase/supabase.module';
import { RedisModule } from '../../services/redis/redis.module';

@Module({
  imports: [SupabaseModule, RedisModule],
  controllers: [CustomerController],
  providers: [CustomerService, CustomerAuthGuard],
  exports: [CustomerService, CustomerAuthGuard],
})
export class CustomerModule {}
