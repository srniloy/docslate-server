import { Injectable } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  updateUser(
    id: string,
    data: Partial<Pick<User, 'name' | 'passwordHash' | 'isVerified' | 'isActive' | 'role' | 'photo'>>,
  ): Promise<User> {
    return this.prisma.user.update({ where: { id }, data });
  }

  createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    isVerified?: boolean;
  }): Promise<User> {
    return this.prisma.user.create({ data });
  }

  deactivateUser(id: string): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { isActive: false } });
  }

  deleteUser(id: string): Promise<User> {
    return this.prisma.user.delete({ where: { id } });
  }

  updateLastActive(id: string): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { lastActiveAt: new Date() } });
  }
}
