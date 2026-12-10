import { Module } from '@nestjs/common';
import { PurchaseOrderController } from './purchase-order.controller';
import { PurchaseOrderService } from './purchase-order.service';
import { PrismaModule } from '../prisma/prisma.module';
import { DeleteHistoryModule } from '../common/delete-history.module';

@Module({
  imports: [PrismaModule, DeleteHistoryModule],
  controllers: [PurchaseOrderController],
  providers: [PurchaseOrderService],
  exports: [PurchaseOrderService],
})
export class PurchaseOrderModule {}
