import {
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JobsService } from './jobs.service';
import { OutboxService } from './outbox.service';
import { AdminAuthGuard } from '../admin/admin-auth.guard';
import { RolesGuard } from '../admin/roles.guard';
import { Roles } from '../admin/decorators/roles.decorator';

@Controller('admin/jobs')
@UseGuards(AdminAuthGuard, RolesGuard)
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
    private readonly outboxService: OutboxService,
  ) {}

  @Roles('super_admin', 'operations_manager')
  @Post('trigger-reconciliation')
  async triggerReconciliation() {
    return this.jobsService.runScheduledJobs(true);
  }

  @Roles('super_admin', 'operations_manager')
  @Get('status')
  async getStatus() {
    return this.jobsService.getStatus();
  }

  @Roles('super_admin', 'operations_manager')
  @Get('outbox')
  async getOutboxEvents(
    @Query('limit') limit?: number,
    @Query('status') status?: string,
  ) {
    return this.outboxService.getRecentEvents(Number(limit) || 50, status);
  }
}
