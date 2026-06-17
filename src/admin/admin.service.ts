import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../notifications/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AdminUsersResponse,
  AdminUserType,
  DoctorApplicationsResponse,
  DoctorApplicationType,
  AdminAnalyticsType,
  DailyAppointmentCount,
  MonthlyAppointmentCount,
  RoleCount,
  StatusCount,
  MonthlyRevenue,
  SpecialtyCount,
} from './dto/admin-response.type';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private notificationsService: NotificationsService,
  ) {}

  async getUsers(search?: string, role?: string, page = 1, limit = 10): Promise<AdminUsersResponse> {
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (role) {
      where.role = role.toUpperCase();
    }

    const [users, totalCount] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users: users as AdminUserType[],
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
    };
  }

  async updateUserRole(userId: string, role: string): Promise<AdminUserType> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { role: role.toUpperCase() as any },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });

    return updated as AdminUserType;
  }

  async toggleUserStatus(userId: string): Promise<AdminUserType> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isActive: !user.isActive },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });

    return updated as AdminUserType;
  }

  async getDoctorApplications(
    status?: string,
    page = 1,
    limit = 10,
  ): Promise<DoctorApplicationsResponse> {
    const where: any = {};
    const statusUpper = status?.toUpperCase();
    if (statusUpper === 'APPROVED') {
      where.applicationStatus = 'APPROVED';
    } else if (statusUpper === 'REJECTED') {
      where.applicationStatus = 'REJECTED';
    } else {
      where.applicationStatus = 'PENDING';
    }

    const [profiles, totalCount] = await Promise.all([
      this.prisma.doctorProfile.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, email: true } } },
      }),
      this.prisma.doctorProfile.count({ where }),
    ]);

    const applications: DoctorApplicationType[] = profiles.map((p) => ({
      id: p.id,
      userId: p.userId,
      userName: p.user.name,
      userEmail: p.user.email,
      specialty: p.specialty ?? undefined,
      licenseNumber: p.licenseNumber ?? undefined,
      qualifications: p.qualifications ?? undefined,
      consultationFee: p.consultationFee ?? undefined,
      bio: p.bio ?? undefined,
      location: p.location ?? undefined,
      yearsExperience: p.yearsExperience ?? undefined,
      photo: p.photo ?? undefined,
      status: p.applicationStatus,
      rejectionReason: undefined,
      createdAt: p.createdAt,
    }));

    return {
      applications,
      totalPages: Math.ceil(totalCount / limit),
      totalCount,
    };
  }

  async reviewDoctorApplication(
    applicationId: string,
    action: string,
    rejectionReason?: string,
  ): Promise<{ id: string; status: string; rejectionReason?: string }> {
    const profile = await this.prisma.doctorProfile.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });
    if (!profile) throw new NotFoundException('Doctor application not found');

    if (action === 'APPROVE') {
      await this.prisma.doctorProfile.update({
        where: { id: applicationId },
        data: { isVerified: true, verifiedAt: new Date(), applicationStatus: 'APPROVED' },
      });

      await this.notificationsService.createAndPublish({
        userId: profile.userId,
        type: 'APPLICATION_APPROVED',
        title: 'Doctor Application Approved',
        body: 'Congratulations! Your doctor application has been approved. You can now use all doctor features.',
        relatedEntityId: applicationId,
      });

      await this.emailService.sendDoctorApprovalEmail(profile.user.email, profile.user.name);

      return { id: applicationId, status: 'APPROVED' };
    }

    if (action === 'REJECT') {
      if (!rejectionReason) throw new BadRequestException('Rejection reason is required');

      await this.prisma.doctorProfile.update({
        where: { id: applicationId },
        data: { applicationStatus: 'REJECTED' },
      });

      await this.notificationsService.createAndPublish({
        userId: profile.userId,
        type: 'APPLICATION_REJECTED',
        title: 'Doctor Application Rejected',
        body: rejectionReason,
        relatedEntityId: applicationId,
      });

      return { id: applicationId, status: 'REJECTED', rejectionReason };
    }

    throw new BadRequestException('Invalid action. Use APPROVE or REJECT.');
  }

  async getAnalytics(): Promise<AdminAnalyticsType> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalAppointments,
      activeUsers,
      revenueResult,
      totalUsers,
      pendingApplications,
      avgRatingResult,
      usersByRoleRaw,
      appointmentsByStatusRaw,
      payments,
      newUsers,
      doctorsBySpecialtyRaw,
    ] = await Promise.all([
      this.prisma.appointment.count(),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amount: true },
      }),
      this.prisma.user.count(),
      this.prisma.doctorProfile.count({ where: { applicationStatus: 'PENDING' } }),
      this.prisma.doctorProfile.aggregate({ _avg: { averageRating: true } }),
      this.prisma.user.groupBy({ by: ['role'], _count: true }),
      this.prisma.appointment.groupBy({ by: ['status'], _count: true }),
      this.prisma.payment.findMany({
        where: { status: 'SUCCEEDED', createdAt: { gte: sixMonthsAgo } },
        select: { amount: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: sixMonthsAgo } },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.doctorProfile.findMany({
        where: { specialty: { not: null }, applicationStatus: 'APPROVED' },
        select: { specialty: true },
      }),
    ]);

    // --- existing daily/monthly appointment aggregation ---
    const recentAppointments = await this.prisma.appointment.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const dailyMap = new Map<string, number>();
    const monthlyMap = new Map<string, number>();

    for (const apt of recentAppointments) {
      const d = apt.createdAt;
      const dayKey = d.toISOString().slice(0, 10);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      dailyMap.set(dayKey, (dailyMap.get(dayKey) ?? 0) + 1);
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) ?? 0) + 1);
    }

    const dailyAppointments: DailyAppointmentCount[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyAppointments.push({ date: key, count: dailyMap.get(key) ?? 0 });
    }

    const monthlyAppointments: MonthlyAppointmentCount[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyAppointments.push({ month: key, count: monthlyMap.get(key) ?? 0 });
    }

    // --- users by role ---
    const usersByRole: RoleCount[] = usersByRoleRaw.map((r) => ({
      role: r.role,
      count: r._count,
    }));

    // --- appointments by status ---
    const appointmentsByStatus: StatusCount[] = appointmentsByStatusRaw.map((r) => ({
      status: r.status,
      count: r._count,
    }));

    // --- monthly revenue (last 6 months) ---
    const revenueMonthMap = new Map<string, number>();
    for (const p of payments) {
      const key = `${p.createdAt.getFullYear()}-${String(p.createdAt.getMonth() + 1).padStart(2, '0')}`;
      revenueMonthMap.set(key, (revenueMonthMap.get(key) ?? 0) + p.amount);
    }
    const monthlyRevenue: MonthlyRevenue[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyRevenue.push({ month: key, amount: revenueMonthMap.get(key) ?? 0 });
    }

    // --- monthly new users ---
    const newUserMonthMap = new Map<string, number>();
    for (const u of newUsers) {
      const key = `${u.createdAt.getFullYear()}-${String(u.createdAt.getMonth() + 1).padStart(2, '0')}`;
      newUserMonthMap.set(key, (newUserMonthMap.get(key) ?? 0) + 1);
    }
    const monthlyNewUsers: MonthlyAppointmentCount[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyNewUsers.push({ month: key, count: newUserMonthMap.get(key) ?? 0 });
    }

    // --- doctors by specialty ---
    const specialtyMap = new Map<string, number>();
    for (const dp of doctorsBySpecialtyRaw) {
      const s = dp.specialty!;
      specialtyMap.set(s, (specialtyMap.get(s) ?? 0) + 1);
    }
    const doctorsBySpecialty: SpecialtyCount[] = Array.from(specialtyMap.entries())
      .map(([specialty, count]) => ({ specialty, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalAppointments,
      activeUsers,
      totalRevenue: revenueResult._sum.amount ?? 0,
      dailyAppointments,
      monthlyAppointments,
      totalUsers,
      pendingApplications,
      averageRating: avgRatingResult._avg.averageRating ?? 0,
      usersByRole,
      appointmentsByStatus,
      monthlyRevenue,
      monthlyNewUsers,
      doctorsBySpecialty,
    };
  }

  async broadcastNotification(
    title: string,
    message: string,
    priority?: string,
  ): Promise<boolean> {
    const users = await this.prisma.user.findMany({ select: { id: true } });
    const type = priority === 'urgent' ? 'URGENT_BROADCAST' : priority === 'high' ? 'HIGH_BROADCAST' : 'BROADCAST';

    for (const user of users) {
      await this.notificationsService.createAndPublish({
        userId: user.id,
        type,
        title,
        body: message,
      });
    }

    return true;
  }
}
