import { Body, Controller, Get, Header, Put, UseGuards } from '@nestjs/common';
import { IsObject } from 'class-validator';
import { DeptBannersService } from './dept-banners.service';
import { AdminAuthGuard } from '../admin/admin-auth.guard';
import { RolesGuard } from '../admin/roles.guard';
import { Roles } from '../admin/decorators/roles.decorator';

export class SaveDeptBannersDto {
  @IsObject()
  banners: Record<string, any>;
}

@Controller('cms')
export class DeptBannersPublicController {
  constructor(private readonly deptBanners: DeptBannersService) {}

  @Get('dept-banners')
  @Header('Cache-Control', 'no-cache')
  async get() {
    const { banners, updatedAt } = await this.deptBanners.get();
    return { banners, updatedAt };
  }
}

@Controller('admin/cms')
@UseGuards(AdminAuthGuard, RolesGuard)
export class DeptBannersAdminController {
  constructor(private readonly deptBanners: DeptBannersService) {}

  @Get('dept-banners')
  async get() {
    return this.deptBanners.get();
  }

  @Roles('super_admin', 'marketing_manager')
  @Put('dept-banners')
  async save(@Body() dto: SaveDeptBannersDto) {
    return this.deptBanners.save(dto.banners);
  }
}
