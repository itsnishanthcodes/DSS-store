import { Body, Controller, Get, Header, Put, UseGuards } from '@nestjs/common';
import { IsObject } from 'class-validator';
import { HomeStudioService } from './home-studio.service';
import { AdminAuthGuard } from '../admin/admin-auth.guard';
import { RolesGuard } from '../admin/roles.guard';
import { Roles } from '../admin/decorators/roles.decorator';

export class SaveHomeStudioDto {
  @IsObject()
  config: Record<string, any>;
}

@Controller('cms')
export class HomeStudioPublicController {
  constructor(private readonly homeStudio: HomeStudioService) {}

  @Get('home-studio')
  @Header('Cache-Control', 'no-cache')
  async get() {
    const { config, updatedAt } = await this.homeStudio.get();
    return { config, updatedAt };
  }
}

@Controller('admin/cms')
@UseGuards(AdminAuthGuard, RolesGuard)
export class HomeStudioAdminController {
  constructor(private readonly homeStudio: HomeStudioService) {}

  @Get('home-studio')
  async get() {
    return this.homeStudio.get();
  }

  @Roles('super_admin', 'marketing_manager')
  @Put('home-studio')
  async save(@Body() dto: SaveHomeStudioDto) {
    return this.homeStudio.save(dto.config);
  }
}
