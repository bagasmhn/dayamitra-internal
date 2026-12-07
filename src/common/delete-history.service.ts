import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DeleteHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async logDelete(entityName: string, recordId: number, recordData: any, user?: { userId?: number; fullName?: string; email?: string }) {
    try {
      await this.prisma.deleteHistory.create({
        data: {
          entityName,
          recordId,
          recordData: recordData ? (recordData as any) : undefined,
          deletedBy: user?.userId || null,
          deletedByName: user?.fullName || user?.email || null,
        },
      });
    } catch (err) {
      console.error('Failed to log delete history:', err);
    }
  }

  async findAll(entityName?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const where = entityName ? { entityName } : {};

    const [data, total] = await Promise.all([
      this.prisma.deleteHistory.findMany({
        where,
        skip,
        take: limit,
        orderBy: { deletedAt: 'desc' },
      }),
      this.prisma.deleteHistory.count({ where }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }
}
