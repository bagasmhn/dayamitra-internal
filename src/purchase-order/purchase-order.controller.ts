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
import { PurchaseOrderService } from './purchase-order.service';

class ImportPurchaseOrderDto {
  sheetName?: string;
}

@ApiTags('purchase-order')
@Controller('purchase-order')
@UseGuards(JwtAuthGuard)
export class PurchaseOrderController {
  constructor(private readonly purchaseOrderService: PurchaseOrderService) {}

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
          description: 'Nama sheet spesifik yang ingin di-scan (opsional)',
          example: 'Purchase Order',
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
    return this.purchaseOrderService.importExcel(file.buffer);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get()
  @ApiQuery({ name: 'search', required: false, type: String, description: 'Bisa multiple dipisah koma atau string' })
  @ApiQuery({ name: 'sow', required: false, type: String })
  @ApiQuery({ name: 'uic', required: false, type: String })
  @ApiQuery({ name: 'regional', required: false, type: String })
  @ApiQuery({ name: 'year', required: false, type: String })
  @ApiQuery({ name: 'month', required: false, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findAll(
    @Query('search') search?: string | string[],
    @Query('sow') sow?: string,
    @Query('uic') uic?: string,
    @Query('regional') regional?: string,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.purchaseOrderService.findAll(
      search,
      sow,
      uic,
      regional,
      year,
      month,
      page ? Number(page) : 1,
      limit ? Number(limit) : 50,
    );
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN, Role.USER)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.purchaseOrderService.findOne(Number(id));
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Post()
  async create(@Body() dto: Record<string, any>) {
    return this.purchaseOrderService.create(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.purchaseOrderService.update(Number(id), dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('batch')
  async removeMany(@Body() body: { ids: number[] }, @Req() req: any) {
    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
      throw new BadRequestException('Field "ids" berupa array number wajib dikirim');
    }
    return this.purchaseOrderService.removeMany(body.ids, req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete('all')
  async removeAll(@Req() req: any) {
    return this.purchaseOrderService.removeAll(req.user);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  @Delete(':id')
  async remove(@Param('id') id: string, @Req() req: any) {
    return this.purchaseOrderService.remove(Number(id), req.user);
  }
}
