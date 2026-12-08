import { Module } from '@nestjs/common';
import { CmsController, AdminCmsController } from './cms.controller';
import { CmsService } from './cms.service';
import { HomeStudioService } from './home-studio.service';
import { HomeStudioPublicController, HomeStudioAdminController } from './home-studio.controller';
import { DeptBannersService } from './dept-banners.service';
import { DeptBannersPublicController, DeptBannersAdminController } from './dept-banners.controller';
import { CatalogModule } from '../catalog/catalog.module';
import { AdminModule } from '../admin/admin.module';

@Module({
  imports: [CatalogModule, AdminModule],
  controllers: [CmsController, AdminCmsController, HomeStudioPublicController, HomeStudioAdminController, DeptBannersPublicController, DeptBannersAdminController],
  providers: [CmsService, HomeStudioService, DeptBannersService],
  exports: [CmsService],
})
export class CmsModule {}
