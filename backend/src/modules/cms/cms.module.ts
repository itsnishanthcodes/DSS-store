import { Module } from '@nestjs/common';
import { CmsController, AdminCmsController } from './cms.controller';
import { CmsService } from './cms.service';
import { HomeStudioService } from './home-studio.service';
import { HomeStudioPublicController, HomeStudioAdminController } from './home-studio.controller';
import { CatalogModule } from '../catalog/catalog.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [CatalogModule, AdminModule],
  controllers: [CmsController, AdminCmsController, HomeStudioPublicController, HomeStudioAdminController],
  providers: [CmsService, HomeStudioService],
  exports: [CmsService],
})
export class CmsModule {}
