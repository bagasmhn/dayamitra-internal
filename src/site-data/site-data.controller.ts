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

@ApiTags('site-data')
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
        sheetName: {
          type: 'string',
          description: 'Nama sheet yang ingin di-scan (opsional)',
          example: 'Site Data',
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
    @Body() body?: ImportSiteDataDto,
  ) {
    if (!file) {
      throw new BadRequestException('File Excel wajib dikirim dengan field "file"');
    }
    return this.siteDataService.importExcel(file.buffer, body?.sheetName);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get()
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  async findAll(
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.siteDataService.findAll(search, page ? Number(page) : 1, limit ? Number(limit) : 50);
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
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.siteDataService.remove(Number(id));
  }
}
