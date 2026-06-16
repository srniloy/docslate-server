import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Redis } from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs/promises';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import { UsersService } from '../users/users.service';
import { ChangePasswordInput } from './dto/change-password.input';
import { LoginInput } from './dto/login.input';
import { RegisterInput } from './dto/register.input';
import { UpdateProfileInput } from './dto/update-profile.input';

const BCRYPT_ROUNDS = 12;
const VERIFY_TTL = 60 * 60 * 24;   // 24 h
const RESET_TTL = 60 * 60;          // 1 h
const LOGIN_LOCKOUT_TTL = 15 * 60; // 15 min
const MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    private users: UsersService,
    private jwt: JwtService,
    private email: EmailService,
    private prisma: PrismaService,
    @Inject(REDIS_CLIENT) private redis: Redis,
  ) {}

  async register(input: RegisterInput) {
    const existing = await this.users.findByEmail(input.email);
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const isDoctor = input.role === Role.DOCTOR;
    const user = await this.users.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role ?? Role.PATIENT,
      isVerified: isDoctor ? true : undefined,
    });

    // Create empty doctor profile for DOCTOR role
    if (isDoctor) {
      await this.prisma.doctorProfile.create({
        data: { userId: user.id },
      });
    } else {
      // Send verification email only for non-doctor users
      const token = uuidv4();
      await this.redis.setex(`verify:${token}`, VERIFY_TTL, user.id);
      await this.email.sendVerificationEmail(user.email, token);
    }

    return user;
  }

  async verifyEmail(token: string) {
    const userId = await this.redis.get(`verify:${token}`);
    if (!userId) throw new BadRequestException('Invalid or expired verification token');

    await this.users.updateUser(userId, { isVerified: true });
    await this.redis.del(`verify:${token}`);
    return true;
  }

  async login(input: LoginInput) {
    const lockKey = `login:lock:${input.email}`;
    const failKey = `login:fail:${input.email}`;

    const locked = await this.redis.get(lockKey);
    if (locked) {
      throw new UnauthorizedException(
        'Account temporarily locked due to too many failed attempts. Try again in 15 minutes.',
      );
    }

    const user = await this.users.findByEmail(input.email);
    if (!user) {
      await this.trackFailedAttempt(failKey, lockKey);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      await this.trackFailedAttempt(failKey, lockKey);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isVerified)
      throw new UnauthorizedException('Please verify your email before logging in');
    if (!user.isActive) throw new UnauthorizedException('Account is deactivated');

    // Clear failed attempts on successful login
    await this.redis.del(failKey);

    const tokens = this.generateTokens(user);
    await this.storeRefreshToken(user.id, tokens.refreshToken);
    await this.users.updateLastActive(user.id);

    let doctorApplicationStatus: string | undefined;
    if (user.role === Role.DOCTOR) {
      const profile = await this.prisma.doctorProfile.findUnique({
        where: { userId: user.id },
        select: { applicationStatus: true },
      });
      doctorApplicationStatus = profile?.applicationStatus ?? 'NOT_SUBMITTED';
    }

    return { ...tokens, user: { ...user, photo: user.photo ?? undefined }, doctorApplicationStatus };
  }

  async logout(userId: string) {
    await this.prisma.refreshToken.deleteMany({ where: { userId } });
    return true;
  }

  async forgotPassword(email: string) {
    const user = await this.users.findByEmail(email);
    if (!user) return true; // silent — prevents user enumeration

    const token = uuidv4();
    await this.redis.setex(`reset:${token}`, RESET_TTL, user.id);
    await this.email.sendPasswordResetEmail(user.email, token);
    return true;
  }

  async resetPassword(token: string, newPassword: string) {
    const userId = await this.redis.get(`reset:${token}`);
    if (!userId) throw new BadRequestException('Invalid or expired reset token');

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await this.users.updateUser(userId, { passwordHash });
    await this.redis.del(`reset:${token}`);
    return true;
  }

  async refreshToken(refreshToken: string) {
    let decoded: { sub: string };
    try {
      decoded = this.jwt.verify(refreshToken) as { sub: string };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.userId !== decoded.sub || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.users.findById(decoded.sub);
    if (!user || !user.isActive) throw new UnauthorizedException('User not found');

    // Rotate: delete old token, issue new ones
    await this.prisma.refreshToken.delete({ where: { tokenHash } });
    const tokens = this.generateTokens(user);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    let photoUrl: string | undefined;
    if (input.photo && input.photo.startsWith('data:')) {
      const matches = input.photo.match(/^data:image\/(\w+);base64,(.+)$/);
      if (matches) {
        const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
        const buffer = Buffer.from(matches[2], 'base64');
        const fileName = `user-photo-${uuidv4()}.${ext}`;
        const uploadDir = path.join(process.cwd(), 'uploads', 'users');
        await fs.mkdir(uploadDir, { recursive: true });
        await fs.writeFile(path.join(uploadDir, fileName), buffer);
        photoUrl = `/uploads/users/${fileName}`;
      }
    }

    return this.users.updateUser(userId, {
      name: input.name,
      ...(photoUrl ? { photo: photoUrl } : {}),
    });
  }

  async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await this.users.updateUser(userId, { passwordHash });
    return true;
  }

  async deleteAccount(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    await this.users.deleteUser(userId);
    return true;
  }

  private async trackFailedAttempt(failKey: string, lockKey: string) {
    const attempts = await this.redis.incr(failKey);
    await this.redis.expire(failKey, LOGIN_LOCKOUT_TTL);

    if (attempts >= MAX_FAILED_ATTEMPTS) {
      await this.redis.setex(lockKey, LOGIN_LOCKOUT_TTL, '1');
      await this.redis.del(failKey);
    }
  }

  private async storeRefreshToken(userId: string, token: string) {
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    await this.prisma.refreshToken.create({ data: { userId, tokenHash, expiresAt } });
  }

  private hashToken(token: string): string {
    // Simple deterministic hash — bcrypt is not used here as we need lookup by hash
    const crypto = require('crypto') as typeof import('crypto');
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private generateTokens(user: { id: string; email: string; role: Role }) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwt.sign(payload, {
      expiresIn: 7 * 24 * 60 * 60, // 7 days
    });
    const refreshToken = this.jwt.sign(
      { sub: user.id },
      { expiresIn: 30 * 24 * 60 * 60 }, // 30 days
    );
    return { accessToken, refreshToken };
  }
}
