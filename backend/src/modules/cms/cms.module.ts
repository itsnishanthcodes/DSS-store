import { Module } from '@nestjs/common';
import { CmsController, AdminCmsController } from './cms.controller';
import { CmsService } from './cms.service';
import { CatalogModule } from '../catalog/catalog.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [CatalogModule, AdminModule],
  controllers: [CmsController, AdminCmsController],
  providers: [CmsService],
  exports: [CmsService],
})
export class CmsModule {}
