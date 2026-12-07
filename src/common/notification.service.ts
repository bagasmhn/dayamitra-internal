import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class NotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(type?: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    // Kita bisa ambil dari DeleteHistory atau membuat model Notification tersendiri.
    // Untuk menyambungkan pusat notifikasi sistem dengan log aktivitas (termasuk penghapusan data & sistem),
    // kita gabungkan data delete history atau buat model khusus.
    const histories = await this.prisma.deleteHistory.findMany({
      skip,
      take: limit,
      orderBy: { deletedAt: 'desc' },
    });

    const notifications = histories.map((item) => ({
      id: item.id,
      type: 'WARNING', // atau DANGER karena penghapusan
      title: `Data ${item.entityName} Dihapus`,
      message: `Record ID ${item.recordId} telah dihapus oleh ${item.deletedByName || 'System'} pada ${new Date(item.deletedAt).toLocaleString('id-ID')}`,
      createdAt: item.deletedAt,
    }));

    const total = await this.prisma.deleteHistory.count();

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: notifications,
    };
  }
}
