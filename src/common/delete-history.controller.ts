import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { RolesGuard } from '../auth/guard/roles.guard';
import { Roles } from '../auth/decorators/roles.decorators';
import { DeleteHistoryService } from './delete-history.service';

@ApiTags('delete-history')
@Controller('delete-history')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPERADMIN)
export class DeleteHistoryController {
  constructor(private readonly deleteHistoryService: DeleteHistoryService) {}

  @ApiBearerAuth()
  @Get()
  @ApiQuery({ name: 'entityName', required: false, type: String, description: 'Filter berdasarkan entity (misal: SiteData, WorkOrder)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('entityName') entityName?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.deleteHistoryService.findAll(
      entityName,
      page ? Number(page) : 1,
      limit ? Number(limit) : 50,
    );
  }
}
