import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Inject, Logger } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { PrismaService } from '../prisma/prisma.service';
import { AppointmentStatus, Role } from '@prisma/client';
import { VideoSessionType } from './entities/video-session.entity';
import { ParticipantEvent, ParticipantEventKind } from './entities/participant-event.entity';

const JITSI_DOMAIN = 'meet.jit.si';

@Injectable()
export class TelemedicineService {
  private readonly logger = new Logger(TelemedicineService.name);

  constructor(
    private prisma: PrismaService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {}

  generateRoomUrl(appointmentId: string): string {
    return `https://${JITSI_DOMAIN}/DocSlate-${appointmentId}`;
  }

  async joinVideoSession(
    appointmentId: string,
    userId: string,
    role: Role,
  ): Promise<VideoSessionType> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true } },
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    const isParticipant =
      appointment.patientId === userId || appointment.doctorId === userId;

    if (!isParticipant && role !== Role.ADMIN) {
      throw new ForbiddenException('You are not a participant in this appointment');
    }

    if (appointment.appointmentType !== 'TELEMEDICINE') {
      throw new BadRequestException('This is not a telemedicine appointment');
    }

    if (appointment.status !== AppointmentStatus.CONFIRMED && appointment.status !== AppointmentStatus.IN_PROGRESS) {
      throw new BadRequestException('Video calls are only available for confirmed or in-progress appointments');
    }

    let meetingRoomUrl = appointment.meetingRoomUrl;
    if (!meetingRoomUrl) {
      meetingRoomUrl = this.generateRoomUrl(appointment.id);
      await this.prisma.appointment.update({
        where: { id: appointmentId },
        data: { meetingRoomUrl },
      });
    }

    if (appointment.status === AppointmentStatus.CONFIRMED) {
      await this.prisma.appointment.update({
        where: { id: appointmentId },
        data: { status: AppointmentStatus.IN_PROGRESS },
      });
    }

    const participantName =
      appointment.patientId === userId
        ? appointment.patient.name
        : appointment.doctor.name;

    const eventPayload: ParticipantEvent = {
      appointmentId,
      userId,
      userName: participantName,
      role: role === Role.PATIENT ? 'patient' : 'doctor',
      event: ParticipantEventKind.JOINED,
    };

    await this.pubSub.publish(`PARTICIPANT_EVENT_${appointmentId}`, {
      onParticipantJoined: eventPayload,
    });

    this.logger.log(`User ${userId} joined video session for appointment ${appointmentId}`);

    return {
      meetingRoomUrl,
      roomName: `DocSlate-${appointment.id}`,
      domain: JITSI_DOMAIN,
    };
  }

  async notifyParticipantLeft(
    appointmentId: string,
    userId: string,
  ): Promise<void> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true } },
      },
    });

    if (!appointment) return;

    const participantName =
      appointment.patientId === userId
        ? appointment.patient.name
        : appointment.doctor.name;

    const role = appointment.patientId === userId ? 'patient' : 'doctor';

    const eventPayload: ParticipantEvent = {
      appointmentId,
      userId,
      userName: participantName,
      role,
      event: ParticipantEventKind.LEFT,
    };

    await this.pubSub.publish(`PARTICIPANT_EVENT_${appointmentId}`, {
      onParticipantJoined: eventPayload,
    });
  }

  async generateAndSaveRoomUrl(appointmentId: string): Promise<string> {
    const url = this.generateRoomUrl(appointmentId);
    await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: { meetingRoomUrl: url },
    });
    this.logger.log(`Generated room URL for appointment ${appointmentId}: ${url}`);
    return url;
  }

  async getPendingTelemedicineAppointments(): Promise<
    { id: string; scheduledDate: string; startTime: string }[]
  > {
    const now = new Date();
    const nowMs = now.getTime();
    const fiveMinLater = nowMs + 5 * 60 * 1000;

    const todayYear = now.getFullYear();
    const todayMonth = String(now.getMonth() + 1).padStart(2, '0');
    const todayDay = String(now.getDate()).padStart(2, '0');
    const todayStr = `${todayYear}-${todayMonth}-${todayDay}`;
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tmwYear = tomorrow.getFullYear();
    const tmwMonth = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const tmwDay = String(tomorrow.getDate()).padStart(2, '0');
    const tomorrowStr = `${tmwYear}-${tmwMonth}-${tmwDay}`;

    const appointments = await this.prisma.appointment.findMany({
      where: {
        appointmentType: 'TELEMEDICINE',
        status: AppointmentStatus.CONFIRMED,
        meetingRoomUrl: null,
        scheduledDate: { gte: todayStr, lte: tomorrowStr },
      },
      select: { id: true, scheduledDate: true, startTime: true },
    });

    return appointments.filter((a) => {
      const apptMs = this.toMs(a.scheduledDate, a.startTime);
      return apptMs >= nowMs && apptMs <= fiveMinLater;
    });
  }

  private toMs(scheduledDate: string, startTime: string): number {
    const [timePart, period] = startTime.trim().split(' ');
    const [hStr, mStr] = timePart.split(':');
    let h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (period === 'AM' && h === 12) h = 0;
    if (period === 'PM' && h !== 12) h += 12;
    const [year, month, day] = scheduledDate.split('-').map(Number);
    return new Date(year, month - 1, day, h, m, 0, 0).getTime();
  }
}
