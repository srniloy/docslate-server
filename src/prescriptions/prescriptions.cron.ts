import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PrescriptionsCron {
  private readonly logger = new Logger(PrescriptionsCron.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleExpiryAlerts(): Promise<void> {
    const now = new Date();
    const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const expiring = await this.prisma.prescription.findMany({
      where: {
        expiresAt: {
          gte: now,
          lte: threeDaysLater,
        },
      },
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { select: { name: true } },
      },
    });

    for (const rx of expiring) {
      const alreadySent = await this.prisma.notification.findFirst({
        where: { type: 'PRESCRIPTION_EXPIRING', relatedEntityId: rx.id },
        select: { id: true },
      });
      if (alreadySent) continue;

      try {
        await this.prisma.notification.create({
          data: {
            userId: rx.patientId,
            type: 'PRESCRIPTION_EXPIRING',
            title: 'Prescription Expiring Soon',
            body: `Your prescription from Dr. ${rx.doctor.name} expires on ${rx.expiresAt!.toISOString().split('T')[0]}. Please renew if needed.`,
            relatedEntityId: rx.id,
          },
        });
        this.logger.log(`Expiry alert sent for prescription ${rx.id}`);
      } catch (err) {
        this.logger.error(`Failed to send expiry alert for prescription ${rx.id}: ${(err as Error).message}`);
      }
    }
  }
}
