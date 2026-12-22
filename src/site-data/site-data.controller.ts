import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  NotFoundException,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guard/jwt-auth.guard';
import { RolesGuard } from '../auth/guard/roles.guard';
import { Roles } from '../auth/decorators/roles.decorators';
import { SiteDataService } from './site-data.service';

class ImportSiteDataDto {
  sheetName?: string;
}

@ApiTags('mkt')
@Controller('site-data')
@UseGuards(JwtAuthGuard)
export class SiteDataController {
  constructor(private readonly siteDataService: SiteDataService) {}

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post('import')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'File Excel (.xlsx / .xls)',
        },
      },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    }),
  )
  async importExcel(
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) {
      throw new BadRequestException('File Excel wajib dikirim dengan field "file"');
    }
    return this.siteDataService.importExcel(file.buffer);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get('missing-tsel')
  async getMissingTselSiteIds() {
    return this.siteDataService.getMissingTselSiteIds();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get()
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'hasProjectId', required: false, type: String, description: 'Filter memiliki projectId ("true" / "false")' })
  @ApiQuery({ name: 'hasPo', required: false, type: String, description: 'Filter memiliki nomor PO ("true" / "false")' })
  @ApiQuery({ name: 'region', required: false, type: String, description: 'Filter multipart / multiple region dipisah koma' })
  @ApiQuery({ name: 'mktStatus', required: false, type: String, description: 'Filter multipart / multiple mktStatus dipisah koma' })
  @ApiQuery({ name: 'pidYear', required: false, type: String, description: 'Filter multipart / multiple pidYear dipisah koma' })
  @ApiQuery({ name: 'sow', required: false, type: String, description: 'Filter multipart / multiple sow dipisah koma' })
  @ApiQuery({ name: 'portofolio', required: false, type: String, description: 'Filter multipart / multiple portofolio dipisah koma' })
  async findAll(
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('hasProjectId') hasProjectId?: string,
    @Query('hasPo') hasPo?: string,
    @Query('region') region?: string,
    @Query('mktStatus') mktStatus?: string,
    @Query('pidYear') pidYear?: string,
    @Query('sow') sow?: string,
    @Query('portofolio') portofolio?: string,
  ) {
    return this.siteDataService.findAll(
      search,
      page ? Number(page) : 1,
      limit ? Number(limit) : 50,
      hasProjectId,
      hasPo,
      region,
      mktStatus,
      pidYear,
      sow,
      portofolio,
    );
  }
@ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    const item = await this.siteDataService.findOne(Number(id));
    if (!item) throw new NotFoundException(`SiteData dengan ID ${id} tidak ditemukan`);
    return item;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post('scan-pid')
  async scanPid() {
    return this.siteDataService.scanAndFillPid();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post('scan-all')
  async scanAll() {
    return this.siteDataService.scanAll();
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post()
  async create(@Body() dto: Record<string, any>) {
    return this.siteDataService.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.siteDataService.update(Number(id), dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('batch')
  async removeMany(@Body() body: { ids: number[] }, @Req() req: any) {
    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
      throw new BadRequestException('Field "ids" berupa array number wajib dikirim');
    }
    return this.siteDataService.removeMany(body.ids, req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('all')
  async removeAll(@Req() req: any) {
    return this.siteDataService.removeAll(req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    return this.siteDataService.remove(Number(id), req.user);
  }
}
