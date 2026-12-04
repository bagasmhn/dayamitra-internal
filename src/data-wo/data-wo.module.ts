import { Module } from '@nestjs/common';
import { DataWoController } from './data-wo.controller';
import { DataWoService } from './data-wo.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DataWoController],
  providers: [DataWoService],
  exports: [DataWoService],
})
export class DataWoModule {}
