import { Injectable, UnauthorizedException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto, ChangePasswordDto, UpdateRoleDto, UpdateProfileDto, CreateUserDto, UpdateUserDto } from './dto/auth.dto';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  private generateEmail(fullName: string): string {
    const cleaned = fullName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '');
    return `${cleaned}@mitratel.com`;
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email ini sudah terdaftar.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        email,
        password: hashedPassword,
        role: Role.USER,
      },
    });

    return {
      message: 'Registrasi berhasil. Silakan login.',
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau password salah.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email atau password salah.');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const token = this.jwtService.sign(payload);

    return {
      message: 'Login berhasil',
      accessToken: token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    };
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User tidak ditemukan.');
    }

    const isMatch = await bcrypt.compare(dto.oldPassword, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Password lama salah.');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return {
      message: 'Password berhasil diperbarui.',
    };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const email = dto.email.toLowerCase().trim();

    const existing = await this.prisma.user.findFirst({
      where: {
        email,
        NOT: { id: userId },
      },
    });

    if (existing) {
      throw new ConflictException('Email sudah digunakan oleh akun lain.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName,
        email,
      },
    });

    return {
      message: 'Profil berhasil diperbarui.',
      user: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        role: updated.role,
      },
    };
  }

  async updateUserRole(targetUserId: number, dto: UpdateRoleDto, currentUserId: number) {
    const currentUser = await this.prisma.user.findUnique({
      where: { id: currentUserId },
    });

    if (!currentUser || currentUser.role !== Role.SUPERADMIN) {
      throw new ForbiddenException('Hanya akun SUPERADMIN khusus yang berhak mengubah role.');
    }

    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException('User target tidak ditemukan.');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { role: dto.role },
    });

    return {
      message: `Role user ${updatedUser.fullName} berhasil diubah menjadi ${updatedUser.role}`,
      user: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        role: updatedUser.role,
      },
    };
  }

  async getAllUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });
  }

  async getUserById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    return user;
  }

  async createUser(dto: CreateUserDto, currentUser: any) {
    // If ADMIN tries to create a SUPERADMIN, forbid it
    if (currentUser.role === Role.ADMIN && dto.role === Role.SUPERADMIN) {
      throw new ForbiddenException('ADMIN tidak diizinkan membuat akun SUPERADMIN.');
    }

    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existing) {
      throw new ConflictException('Email sudah terdaftar.');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        email,
        password: hashedPassword,
        role: dto.role,
      },
    });

    return {
      message: 'User berhasil dibuat.',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    };
  }

  async updateUser(targetUserId: number, dto: UpdateUserDto, currentUser: any) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    // Restriction checks:
    // 1. ADMIN cannot edit SUPERADMIN
    if (currentUser.role === Role.ADMIN && targetUser.role === Role.SUPERADMIN) {
      throw new ForbiddenException('ADMIN tidak berhak mengubah akun SUPERADMIN.');
    }

    // 2. ADMIN cannot set role to SUPERADMIN or change another ADMIN's role if needed, or if ADMIN tries to set role to SUPERADMIN
    if (currentUser.role === Role.ADMIN && dto.role === Role.SUPERADMIN) {
      throw new ForbiddenException('ADMIN tidak berhak memberikan role SUPERADMIN.');
    }

    const email = dto.email.toLowerCase().trim();
    const existingEmail = await this.prisma.user.findFirst({
      where: {
        email,
        NOT: { id: targetUserId },
      },
    });

    if (existingEmail) {
      throw new ConflictException('Email sudah digunakan oleh user lain.');
    }

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        fullName: dto.fullName,
        email,
        role: dto.role,
      },
    });

    return {
      message: 'User berhasil diperbarui.',
      user: {
        id: updated.id,
        fullName: updated.fullName,
        email: updated.email,
        role: updated.role,
      },
    };
  }

  async resetUserPassword(targetUserId: number, newPassword: string | undefined, currentUser: any) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    if (currentUser.role === Role.ADMIN && targetUser.role === Role.SUPERADMIN) {
      throw new ForbiddenException('ADMIN tidak berhak mereset password SUPERADMIN.');
    }

    const passwordToSet = newPassword || 'mitratel123';
    const hashedPassword = await bcrypt.hash(passwordToSet, 10);

    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { password: hashedPassword },
    });

    return {
      message: `Password user ${targetUser.fullName} berhasil direset.`,
      defaultPassword: newPassword ? undefined : passwordToSet,
    };
  }

  async deleteUser(targetUserId: number, currentUser: any) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new NotFoundException('User tidak ditemukan.');
    }

    if (currentUser.role === Role.ADMIN && targetUser.role === Role.SUPERADMIN) {
      throw new ForbiddenException('ADMIN tidak berhak menghapus akun SUPERADMIN.');
    }

    if (targetUser.id === currentUser.id) {
      throw new ForbiddenException('Anda tidak dapat menghapus akun Anda sendiri.');
    }

    await this.prisma.user.delete({
      where: { id: targetUserId },
    });

    return {
      message: `User ${targetUser.fullName} berhasil dihapus.`,
    };
  }
}
