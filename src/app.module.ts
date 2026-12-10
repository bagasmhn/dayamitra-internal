import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { SeedService } from './seed.service';
import { SiteDataModule } from './site-data/site-data.module';
import { DataWoModule } from './data-wo/data-wo.module';
import { PurchaseOrderModule } from './purchase-order/purchase-order.module';

import { DeleteHistoryModule } from './common/delete-history.module';

@Module({
  imports: [AuthModule, SiteDataModule, DataWoModule, PurchaseOrderModule, PrismaModule, DeleteHistoryModule],
  controllers: [AppController],
  providers: [AppService, PrismaService, SeedService],
})
export class AppModule {}
