import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  constructor(private prisma: PrismaService) {}

  async onApplicationBootstrap() {
    const superAdminEmail = 'superadmin@mitratel.com';
    const existing = await this.prisma.user.findUnique({
      where: { email: superAdminEmail },
    });

    if (!existing) {
      const hashedPassword = await bcrypt.hash('superadmin123', 10);
      await this.prisma.user.create({
        data: {
          fullName: 'Super Admin',
          email: superAdminEmail,
          password: hashedPassword,
          role: 'SUPERADMIN',
        },
      });
      console.log('Akun khusus SUPERADMIN berhasil dibuat: superadmin@mitratel.com / superadmin123');
    }
  }
}
