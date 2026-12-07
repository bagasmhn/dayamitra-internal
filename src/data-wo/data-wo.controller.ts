import {
  BadRequestException,
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Param,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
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
import { DataWoService } from './data-wo.service';

class ImportWoDto {
  sheetName?: string;
}

@ApiTags('data-workorder')
@Controller('data-workorder')
@UseGuards(JwtAuthGuard)
export class DataWoController {
  constructor(private readonly dataWoService: DataWoService) {}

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
          description: 'File Excel (.xlsx / .xls) Data All WO',
        },
        sheetName: {
          type: 'string',
          description: 'Nama sheet spesifik yang ingin di-scan (opsional)',
          example: 'Data All WO',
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
    @Body() body?: ImportWoDto,
  ) {
    if (!file) {
      throw new BadRequestException(
        'File Excel wajib dikirim dengan field "file"',
      );
    }

    return this.dataWoService.importExcel(file.buffer, body?.sheetName);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('filter-scope')
  @ApiQuery({
    name: 'scopeTables',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar scope table yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'customerTables',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar customer table yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'provinces',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar province yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'daerahs',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar daerah yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'sowKoms',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar sow kom yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'bulans',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar bulan yang ingin difilter (bisa lebih dari 1)',
  })
  @ApiQuery({
    name: 'catalogTables',
    required: false,
    isArray: true,
    type: String,
    description: 'Daftar catalog table yang ingin difilter (bisa lebih dari 1)',
  })
  async filterByScope(
    @Query('scopeTables') scopeTables?: string | string[],
    @Query('customerTables') customerTables?: string | string[],
    @Query('provinces') provinces?: string | string[],
    @Query('daerahs') daerahs?: string | string[],
    @Query('sowKoms') sowKoms?: string | string[],
    @Query('bulans') bulans?: string | string[],
    @Query('catalogTables') catalogTables?: string | string[],
  ) {
    return this.dataWoService.findByFilters(
      scopeTables,
      customerTables,
      provinces,
      daerahs,
      sowKoms,
      bulans,
      catalogTables,
    );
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
    return this.dataWoService.findAll(search, page ? Number(page) : 1, limit ? Number(limit) : 50);
  }

    @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.dataWoService.findOne(Number(id));
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post()
  async create(@Body() dto: Record<string, any>) {
    return this.dataWoService.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.dataWoService.update(Number(id), dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('batch')
  async removeMany(@Body() body: { ids: number[] }, @Req() req: any) {
    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
      throw new BadRequestException('Field "ids" berupa array number wajib dikirim');
    }
    return this.dataWoService.removeMany(body.ids, req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('all')
  async removeAll(@Req() req: any) {
    return this.dataWoService.removeAll(req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    return this.dataWoService.remove(Number(id), req.user);
  }
}
