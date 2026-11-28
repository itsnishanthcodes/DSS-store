import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CmsService } from './cms.service';
import {
  CreateBannerDto,
  CreateSectionDto,
  ReorderSectionsDto,
  UpdateBannerDto,
  UpdateSectionDto,
} from './dto/section.dto';
import { AdminAuthGuard } from '../admin/admin-auth.guard';
import { RolesGuard } from '../admin/roles.guard';
import { Roles } from '../admin/decorators/roles.decorator';

@Controller('cms')
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get('homepage')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  async getHomepage() {
    return this.cmsService.getHomepageData();
  }
}

@Controller('admin/cms')
@UseGuards(AdminAuthGuard, RolesGuard)
export class AdminCmsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get('sections')
  async getAllSections() {
    return this.cmsService.getAllSections();
  }

  @Roles('super_admin', 'marketing_manager')
  @Post('sections')
  async createSection(@Body() dto: CreateSectionDto) {
    return this.cmsService.createSection(dto);
  }

  @Roles('super_admin', 'marketing_manager')
  @Put('sections/:id')
  async updateSection(
    @Param('id') id: string,
    @Body() dto: UpdateSectionDto,
  ) {
    return this.cmsService.updateSection(id, dto);
  }

  @Roles('super_admin', 'marketing_manager')
  @Delete('sections/:id')
  async deleteSection(@Param('id') id: string) {
    return this.cmsService.deleteSection(id);
  }

  @Roles('super_admin', 'marketing_manager')
  @Patch('sections/reorder')
  async reorderSections(@Body() dto: ReorderSectionsDto) {
    return this.cmsService.reorderSections(dto.items);
  }

  @Roles('super_admin', 'marketing_manager')
  @Post('banners')
  async createBanner(@Body() dto: CreateBannerDto) {
    return this.cmsService.createBanner(dto);
  }

  @Roles('super_admin', 'marketing_manager')
  @Put('banners/:id')
  async updateBanner(
    @Param('id') id: string,
    @Body() dto: UpdateBannerDto,
  ) {
    return this.cmsService.updateBanner(id, dto);
  }

  @Roles('super_admin', 'marketing_manager')
  @Delete('banners/:id')
  async deleteBanner(@Param('id') id: string) {
    return this.cmsService.deleteBanner(id);
  }
}
