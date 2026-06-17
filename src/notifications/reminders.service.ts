import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { AppointmentStatus } from '@prisma/client';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async send24hReminders(): Promise<void> {
    const target = Date.now() + 24 * 60 * 60 * 1000;
    const tolerance = 2 * 60 * 60 * 1000; // ±2 h window
    await this.processReminders('REMINDER_24H', target, tolerance, '24 hours');
  }

  @Cron('0,30 * * * *')
  async send1hReminders(): Promise<void> {
    const target = Date.now() + 60 * 60 * 1000;
    const tolerance = 15 * 60 * 1000; // ±15 min window
    await this.processReminders('REMINDER_1H', target, tolerance, '1 hour');
  }

  private async processReminders(
    type: string,
    targetMs: number,
    toleranceMs: number,
    label: string,
  ): Promise<void> {
    const minDate = new Date(targetMs - toleranceMs);
    const maxDate = new Date(targetMs + toleranceMs);
    const minYear = minDate.getFullYear();
    const minMonth = String(minDate.getMonth() + 1).padStart(2, '0');
    const minDay = String(minDate.getDate()).padStart(2, '0');
    const minDateStr = `${minYear}-${minMonth}-${minDay}`;
    const maxYear = maxDate.getFullYear();
    const maxMonth = String(maxDate.getMonth() + 1).padStart(2, '0');
    const maxDay = String(maxDate.getDate()).padStart(2, '0');
    const maxDateStr = `${maxYear}-${maxMonth}-${maxDay}`;

    const appointments = await this.prisma.appointment.findMany({
      where: {
        status: AppointmentStatus.CONFIRMED,
        scheduledDate: { gte: minDateStr, lte: maxDateStr },
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
        doctor: { select: { id: true, name: true } },
      },
    });

    for (const appt of appointments) {
      const apptMs = this.toMs(appt.scheduledDate, appt.startTime);
      if (Math.abs(apptMs - targetMs) > toleranceMs) continue;

      const alreadySent = await this.prisma.notification.findFirst({
        where: { type, relatedEntityId: appt.id },
        select: { id: true },
      });
      if (alreadySent) continue;

      try {
        if (appt.patient.email) {
          await this.email.sendAppointmentReminder(
            appt.patient.email,
            appt.patient.name,
            appt.doctor.name,
            appt.scheduledDate,
            appt.startTime,
            label,
          );
        }

        await this.prisma.notification.create({
          data: {
            userId: appt.patientId,
            type,
            title: `Reminder: Appointment in ${label}`,
            body: `Your appointment with ${appt.doctor.name} on ${appt.scheduledDate} at ${appt.startTime} is in ${label}.`,
            relatedEntityId: appt.id,
          },
        });

        this.logger.log(`${type} sent for appointment ${appt.id}`);
      } catch (err) {
        this.logger.error(`Failed to send ${type} for appointment ${appt.id}: ${(err as Error).message}`);
      }
    }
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
