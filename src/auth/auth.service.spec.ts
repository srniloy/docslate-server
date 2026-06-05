import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { EmailService } from '../notifications/email.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const mockUser = {
  id: 'user-uuid-1',
  name: 'Test User',
  email: 'test@example.com',
  passwordHash: bcrypt.hashSync('password123', 1),
  role: Role.PATIENT,
  isVerified: true,
  isActive: true,
  createdAt: new Date(),
};

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<Pick<UsersService, 'findByEmail' | 'findById' | 'updateUser' | 'createUser'>>;
  let jwtService: jest.Mocked<Pick<JwtService, 'sign'>>;
  let redisClient: { get: jest.Mock; setex: jest.Mock; del: jest.Mock };
  let emailService: jest.Mocked<Pick<EmailService, 'sendVerificationEmail' | 'sendPasswordResetEmail'>>;

  beforeEach(async () => {
    redisClient = { get: jest.fn(), setex: jest.fn().mockResolvedValue('OK'), del: jest.fn().mockResolvedValue(1) };
    emailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            updateUser: jest.fn().mockResolvedValue(mockUser),
            createUser: jest.fn().mockResolvedValue(mockUser),
          },
        },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('mock.jwt.token') },
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('7d') },
        },
        { provide: REDIS_CLIENT, useValue: redisClient },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  describe('register', () => {
    it('creates a user and sends verification email', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(null);
      const result = await service.register({
        name: 'Test',
        email: 'new@example.com',
        password: 'password123',
      });
      expect(usersService.createUser).toHaveBeenCalled();
      expect(redisClient.setex).toHaveBeenCalledWith(
        expect.stringMatching(/^verify:/),
        86400,
        mockUser.id,
      );
      expect(emailService.sendVerificationEmail).toHaveBeenCalledWith(mockUser.email, expect.any(String));
      expect(result).toEqual(mockUser);
    });

    it('throws ConflictException when email is taken', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(mockUser);
      await expect(
        service.register({ name: 'X', email: 'test@example.com', password: 'password123' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('verifyEmail', () => {
    it('marks user as verified and deletes token', async () => {
      redisClient.get.mockResolvedValue(mockUser.id);
      const result = await service.verifyEmail('valid-token');
      expect(usersService.updateUser).toHaveBeenCalledWith(mockUser.id, { isVerified: true });
      expect(redisClient.del).toHaveBeenCalledWith('verify:valid-token');
      expect(result).toBe(true);
    });

    it('throws BadRequestException for invalid token', async () => {
      redisClient.get.mockResolvedValue(null);
      await expect(service.verifyEmail('bad-token')).rejects.toThrow(BadRequestException);
    });
  });

  describe('login', () => {
    it('returns tokens and user on valid credentials', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(mockUser);
      const result = await service.login({ email: mockUser.email, password: 'password123' });
      expect(result.accessToken).toBe('mock.jwt.token');
      expect(result.refreshToken).toBe('mock.jwt.token');
      expect(result.user).toEqual(mockUser);
    });

    it('throws UnauthorizedException when user not found', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(null);
      await expect(service.login({ email: 'no@example.com', password: 'x' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException on wrong password', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(mockUser);
      await expect(
        service.login({ email: mockUser.email, password: 'wrongpassword' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when email not verified', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue({ ...mockUser, isVerified: false });
      await expect(
        service.login({ email: mockUser.email, password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when account is deactivated', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue({ ...mockUser, isActive: false });
      await expect(
        service.login({ email: mockUser.email, password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('forgotPassword', () => {
    it('stores reset token and sends email', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(mockUser);
      const result = await service.forgotPassword(mockUser.email);
      expect(redisClient.setex).toHaveBeenCalledWith(
        expect.stringMatching(/^reset:/),
        3600,
        mockUser.id,
      );
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('returns true silently for unknown email (prevents enumeration)', async () => {
      (usersService.findByEmail as jest.Mock).mockResolvedValue(null);
      const result = await service.forgotPassword('unknown@example.com');
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
      expect(result).toBe(true);
    });
  });

  describe('resetPassword', () => {
    it('updates password and deletes token', async () => {
      redisClient.get.mockResolvedValue(mockUser.id);
      const result = await service.resetPassword('valid-reset-token', 'newpassword123');
      expect(usersService.updateUser).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({ passwordHash: expect.any(String) }),
      );
      expect(redisClient.del).toHaveBeenCalledWith('reset:valid-reset-token');
      expect(result).toBe(true);
    });

    it('throws BadRequestException for invalid token', async () => {
      redisClient.get.mockResolvedValue(null);
      await expect(service.resetPassword('bad-token', 'newpass')).rejects.toThrow(BadRequestException);
    });
  });
});
