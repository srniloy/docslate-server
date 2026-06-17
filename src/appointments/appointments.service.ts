import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../notifications/email.service';
import { PaymentService } from '../payments/payment.service';
import { BookAppointmentInput } from './dto/book-appointment.input';
import { AppointmentType } from './entities/appointment.entity';
import { DoctorStatsType, DoctorEarningsType, EarningsBreakdown } from './entities/doctor-stats.entity';
import { AppointmentStatus, PaymentStatus, Role, Prisma } from '@prisma/client';

type AppointmentWithRelations = Prisma.AppointmentGetPayload<{
  include: {
    doctor: { include: { doctorProfile: true } };
    patient: true;
    intakeForm: { select: { id: true } };
    payment: { select: { status: true } };
  };
}>;

function parseDisplayTime(time: string): number {
  const [timePart, period] = time.trim().split(' ');
  const [hStr, mStr] = timePart.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (period === 'AM' && h === 12) h = 0;
  if (period === 'PM' && h !== 12) h += 12;
  return h * 60 + m;
}

function minutesToDisplayTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  const period = h < 12 ? 'AM' : 'PM';
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

function h24ToDisplay(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  const period = h < 12 ? 'AM' : 'PM';
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

function toAppointmentType(raw: AppointmentWithRelations): AppointmentType {
  return {
    id: raw.id,
    doctorId: raw.doctorId,
    doctorName: raw.doctor?.name,
    doctorSpecialty: raw.doctor?.doctorProfile?.specialty ?? undefined,
    patientId: raw.patientId,
    patientName: raw.patient?.name,
    appointmentType: raw.appointmentType,
    scheduledDate: raw.scheduledDate,
    startTime: raw.startTime,
    endTime: raw.endTime,
    status: raw.status,
    consultationNotes: raw.consultationNotes ?? undefined,
    intakeFormId: raw.intakeForm?.id ?? undefined,
    paymentStatus: raw.payment?.status ?? undefined,
    meetingRoomUrl: raw.meetingRoomUrl ?? undefined,
    meetingRoomToken: raw.meetingRoomToken ?? undefined,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

const INCLUDE = {
  doctor: { include: { doctorProfile: true } },
  patient: true,
  intakeForm: { select: { id: true } },
  payment: { select: { status: true } },
} satisfies Prisma.AppointmentInclude;

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private paymentService: PaymentService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {}

  async bookAppointment(patientId: string, input: BookAppointmentInput): Promise<AppointmentType> {
    const doctor = await this.prisma.user.findUnique({
      where: { id: input.doctorId },
      include: { doctorProfile: true },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');

    const availability = await this.prisma.availability.findUnique({
      where: { id: input.availabilityId },
    });
    if (!availability || !availability.isActive) {
      throw new BadRequestException('Availability slot not found or inactive');
    }
    if (availability.doctorId !== input.doctorId) {
      throw new BadRequestException('Availability does not belong to this doctor');
    }

    const startMinutes = parseDisplayTime(input.startTime);
    const endTime = minutesToDisplayTime(startMinutes + availability.slotDuration);

    const conflict = await this.prisma.appointment.findFirst({
      where: {
        doctorId: input.doctorId,
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        status: { notIn: [AppointmentStatus.CANCELLED] },
      },
    });
    if (conflict) throw new BadRequestException('This time slot is already booked');

    const appointment = await this.prisma.appointment.create({
      data: {
        patientId,
        doctorId: input.doctorId,
        appointmentType: input.appointmentType,
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        endTime,
        status: AppointmentStatus.PENDING,
      },
      include: INCLUDE,
    });

    await Promise.all([
      this.prisma.notification.create({
        data: {
          userId: patientId,
          type: 'APPOINTMENT_BOOKED',
          title: 'Appointment Booked',
          body: `Your appointment with ${doctor.name} on ${input.scheduledDate} at ${input.startTime} is pending confirmation.`,
          relatedEntityId: appointment.id,
        },
      }).then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n })),
      this.prisma.notification.create({
        data: {
          userId: input.doctorId,
          type: 'NEW_APPOINTMENT_REQUEST',
          title: 'New Appointment Request',
          body: `${appointment.patient.name} has requested an appointment on ${input.scheduledDate} at ${input.startTime}.`,
          relatedEntityId: appointment.id,
        },
      }).then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n })),
      this.emailService.sendAppointmentBooked(
        appointment.patient.email,
        appointment.patient.name,
        doctor.name,
        input.scheduledDate,
        input.startTime,
      ),
      this.emailService.sendNewAppointmentRequest(
        doctor.email,
        doctor.name,
        appointment.patient.name,
        input.scheduledDate,
        input.startTime,
      ),
    ]);

    this.logger.log(`Appointment booked: ${appointment.id}`);
    return toAppointmentType(appointment);
  }

  async getBookedSlots(doctorId: string, startDate: string, endDate: string): Promise<string[]> {
    const rows = await this.prisma.appointment.findMany({
      where: {
        doctorId,
        scheduledDate: { gte: startDate, lte: endDate },
        status: { notIn: [AppointmentStatus.CANCELLED] },
      },
      select: { scheduledDate: true, startTime: true },
    });
    return rows.map((r) => `${r.scheduledDate}|${r.startTime}`);
  }

  async myAppointments(userId: string, role: Role): Promise<AppointmentType[]> {
    const where = role === Role.DOCTOR ? { doctorId: userId } : { patientId: userId };
    const appointments = await this.prisma.appointment.findMany({
      where,
      include: INCLUDE,
      orderBy: [{ scheduledDate: 'desc' }, { startTime: 'desc' }],
    });
    return appointments.map(toAppointmentType);
  }

  async getAppointment(id: string, userId: string, role: Role): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const isOwner =
      appointment.patientId === userId ||
      appointment.doctorId === userId ||
      role === Role.ADMIN;
    if (!isOwner) throw new ForbiddenException('Access denied');

    return toAppointmentType(appointment);
  }

  async cancelAppointment(id: string, userId: string, role: Role): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const isPatient = appointment.patientId === userId && role === Role.PATIENT;
    const isDoctor = appointment.doctorId === userId && role === Role.DOCTOR;
    if (!isPatient && !isDoctor && role !== Role.ADMIN) throw new ForbiddenException('Access denied');

    if (([AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED] as AppointmentStatus[]).includes(appointment.status)) {
      throw new BadRequestException('Cannot cancel a completed or already cancelled appointment');
    }

    if (isPatient) {
      const apptTime = this.toDateTime(appointment.scheduledDate, appointment.startTime);
      if (apptTime.getTime() - Date.now() < 2 * 60 * 60 * 1000) {
        throw new BadRequestException('Cancellations must be made at least 2 hours before the appointment');
      }
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
      include: INCLUDE,
    });

    const notifyId = isPatient ? appointment.doctorId : appointment.patientId;
    const notifyUser = isPatient ? updated.doctor : updated.patient;
    await Promise.all([
      this.paymentService.refundIfPaid(id),
      this.prisma.notification.create({
        data: {
          userId: notifyId,
          type: 'APPOINTMENT_CANCELLED',
          title: 'Appointment Cancelled',
          body: `The appointment on ${appointment.scheduledDate} at ${appointment.startTime} has been cancelled.`,
          relatedEntityId: id,
        },
      }).then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n })),
      this.emailService.sendAppointmentCancelled(
        notifyUser.email,
        notifyUser.name,
        appointment.scheduledDate,
        appointment.startTime,
      ),
    ]);

    return toAppointmentType(updated);
  }

  async acceptAppointment(id: string, doctorId: string): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new BadRequestException('Only pending appointments can be accepted');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CONFIRMED },
      include: INCLUDE,
    });

    await Promise.all([
      this.prisma.notification.create({
        data: {
          userId: appointment.patientId,
          type: 'APPOINTMENT_CONFIRMED',
          title: 'Appointment Confirmed',
          body: `Your appointment on ${appointment.scheduledDate} at ${appointment.startTime} has been confirmed.`,
          relatedEntityId: id,
        },
      }).then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n })),
      this.emailService.sendAppointmentConfirmed(
        updated.patient.email,
        updated.patient.name,
        updated.doctor.name,
        appointment.scheduledDate,
        appointment.startTime,
      ),
    ]);

    return toAppointmentType(updated);
  }

  async declineAppointment(id: string, doctorId: string, reason?: string): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new BadRequestException('Only pending appointments can be declined');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.CANCELLED },
      include: INCLUDE,
    });

    const body = reason
      ? `Your appointment on ${appointment.scheduledDate} at ${appointment.startTime} was declined. Reason: ${reason}`
      : `Your appointment on ${appointment.scheduledDate} at ${appointment.startTime} was declined by the doctor.`;

    await Promise.all([
      this.paymentService.refundIfPaid(id),
      this.prisma.notification.create({
        data: {
          userId: appointment.patientId,
          type: 'APPOINTMENT_DECLINED',
          title: 'Appointment Declined',
          body,
          relatedEntityId: id,
        },
      }).then((n) => this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: n })),
      this.emailService.sendAppointmentDeclined(
        updated.patient.email,
        updated.patient.name,
        updated.doctor.name,
        appointment.scheduledDate,
        appointment.startTime,
        reason,
      ),
    ]);

    return toAppointmentType(updated);
  }

  async rescheduleAppointment(
    id: string,
    availabilityId: string,
    scheduledDate: string,
    userId: string,
    role: Role,
  ): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const isOwner =
      appointment.patientId === userId ||
      appointment.doctorId === userId ||
      role === Role.ADMIN;
    if (!isOwner) throw new ForbiddenException('Access denied');

    if (([AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED] as AppointmentStatus[]).includes(appointment.status)) {
      throw new BadRequestException('Cannot reschedule a completed or cancelled appointment');
    }

    const availability = await this.prisma.availability.findUnique({ where: { id: availabilityId } });
    if (!availability || !availability.isActive) {
      throw new BadRequestException('Availability slot not found or inactive');
    }

    const newStartTime = h24ToDisplay(availability.startTime);
    const newEndTime = minutesToDisplayTime(
      parseDisplayTime(newStartTime) + availability.slotDuration,
    );

    const conflict = await this.prisma.appointment.findFirst({
      where: {
        doctorId: appointment.doctorId,
        scheduledDate,
        startTime: newStartTime,
        status: { notIn: [AppointmentStatus.CANCELLED] },
        id: { not: id },
      },
    });
    if (conflict) throw new BadRequestException('This time slot is already booked');

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        scheduledDate,
        startTime: newStartTime,
        endTime: newEndTime,
        status: AppointmentStatus.PENDING,
      },
      include: INCLUDE,
    });

    return toAppointmentType(updated);
  }

  async doctorStats(doctorId: string): Promise<DoctorStatsType> {
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = String(today.getMonth() + 1).padStart(2, '0');
    const todayDay = String(today.getDate()).padStart(2, '0');
    const todayStr = `${todayYear}-${todayMonth}-${todayDay}`;

    const dayOfWeek = today.getDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - daysToMonday);
    const wsYear = weekStart.getFullYear();
    const wsMonth = String(weekStart.getMonth() + 1).padStart(2, '0');
    const wsDay = String(weekStart.getDate()).padStart(2, '0');
    const weekStartStr = `${wsYear}-${wsMonth}-${wsDay}`;
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const weYear = weekEnd.getFullYear();
    const weMonth = String(weekEnd.getMonth() + 1).padStart(2, '0');
    const weDay = String(weekEnd.getDate()).padStart(2, '0');
    const weekEndStr = `${weYear}-${weMonth}-${weDay}`;

    const [grouped, todayCount, thisWeekCount, uniquePatients] = await Promise.all([
      this.prisma.appointment.groupBy({
        by: ['status'],
        where: { doctorId },
        _count: true,
      }),
      this.prisma.appointment.count({
        where: { doctorId, scheduledDate: todayStr },
      }),
      this.prisma.appointment.count({
        where: {
          doctorId,
          scheduledDate: { gte: weekStartStr, lte: weekEndStr },
          status: { not: AppointmentStatus.CANCELLED },
        },
      }),
      this.prisma.appointment.findMany({
        where: { doctorId },
        select: { patientId: true },
        distinct: ['patientId'],
      }),
    ]);

    const statusMap = Object.fromEntries(grouped.map((g) => [g.status, g._count]));

    return {
      totalAppointments: grouped.reduce((sum, g) => sum + g._count, 0),
      pendingCount: statusMap[AppointmentStatus.PENDING] ?? 0,
      confirmedCount: statusMap[AppointmentStatus.CONFIRMED] ?? 0,
      completedCount: statusMap[AppointmentStatus.COMPLETED] ?? 0,
      cancelledCount: statusMap[AppointmentStatus.CANCELLED] ?? 0,
      todayCount,
      thisWeekCount,
      totalUniquePatients: uniquePatients.length,
    };
  }

  async patientAppointmentHistory(doctorId: string, patientId: string): Promise<AppointmentType[]> {
    const appointments = await this.prisma.appointment.findMany({
      where: { doctorId, patientId },
      include: { ...INCLUDE, intakeForm: true },
      orderBy: [{ scheduledDate: 'desc' }, { startTime: 'desc' }],
    });
    return appointments.map((a) => ({
      ...toAppointmentType(a as AppointmentWithRelations),
      intakeFormId: (a as any).intakeForm?.id ?? undefined,
    }));
  }

  async startAppointment(id: string, doctorId: string): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');
    if (appointment.status !== AppointmentStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed appointments can be started');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.IN_PROGRESS },
      include: INCLUDE,
    });

    this.logger.log(`Appointment ${id} started by doctor ${doctorId}`);
    return toAppointmentType(updated);
  }

  async completeAppointment(id: string, doctorId: string): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');
    if (appointment.status !== AppointmentStatus.IN_PROGRESS) {
      throw new BadRequestException('Only in-progress appointments can be completed');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: AppointmentStatus.COMPLETED },
      include: INCLUDE,
    });

    // Auto-succeed any pending payment so earnings reflect completed consultations
    await this.prisma.payment.updateMany({
      where: { appointmentId: id, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.SUCCEEDED },
    });

    this.logger.log(`Appointment ${id} completed by doctor ${doctorId}`);
    return toAppointmentType(updated);
  }

  async updateConsultationNotes(id: string, doctorId: string, notes: string): Promise<AppointmentType> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { consultationNotes: notes },
      include: INCLUDE,
    });

    return toAppointmentType(updated);
  }

  async doctorEarnings(doctorId: string): Promise<DoctorEarningsType> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const payments = await this.prisma.payment.findMany({
      where: { doctorId, status: PaymentStatus.SUCCEEDED },
      include: { appointment: { select: { patient: { select: { name: true } }, scheduledDate: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const totalEarnings = payments.reduce((sum, p) => sum + p.amount, 0);
    const thisMonthPayments = payments.filter((p) => p.createdAt >= new Date(monthStart));
    const thisMonthEarnings = thisMonthPayments.reduce((sum, p) => sum + p.amount, 0);

    const breakdown: EarningsBreakdown[] = payments.map((p) => ({
      appointmentId: p.appointmentId,
      patientName: (p.appointment as any).patient?.name ?? 'Unknown',
      scheduledDate: (p.appointment as any).scheduledDate ?? '',
      amount: p.amount,
      status: p.status,
    }));

    return { totalEarnings, thisMonthEarnings, breakdown };
  }

  private toDateTime(scheduledDate: string, startTime: string): Date {
    const minutes = parseDisplayTime(startTime);
    const [year, month, day] = scheduledDate.split('-').map(Number);
    const d = new Date(year, month - 1, day);
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return d;
  }
}
