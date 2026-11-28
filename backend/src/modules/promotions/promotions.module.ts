import { Module } from '@nestjs/common';
import { PromotionsService } from './promotions.service';
import { SupabaseModule } from '../../services/supabase/supabase.module';
import { RedisModule } from '../../services/redis/redis.module';

@Module({
  imports: [SupabaseModule, RedisModule],
  providers: [PromotionsService],
  exports: [PromotionsService],
})
export class PromotionsModule {}
