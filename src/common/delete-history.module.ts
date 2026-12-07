import { Module, Global } from '@nestjs/common';
import { DeleteHistoryService } from './delete-history.service';
import { DeleteHistoryController } from './delete-history.controller';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [DeleteHistoryController, NotificationController],
  providers: [DeleteHistoryService, NotificationService],
  exports: [DeleteHistoryService, NotificationService],
})
export class DeleteHistoryModule {}
