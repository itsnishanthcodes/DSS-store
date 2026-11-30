import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { SeoController } from './seo.controller';

@Module({
  controllers: [CatalogController, SeoController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
