import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SiteDataController } from './site-data.controller';
import { SiteDataAdminGuard } from './site-data-admin.guard';
import { SiteDataService } from './site-data.service';

@Module({
  controllers: [SiteDataController],
  providers: [SiteDataService, PrismaService, SiteDataAdminGuard],
})
export class SiteDataModule {}
