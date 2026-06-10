import { Module } from '@nestjs/common';
import { AppointmentsResolver } from './appointments.resolver';
import { AppointmentsService } from './appointments.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentModule } from '../payments/payment.module';

@Module({
  imports: [PrismaModule, NotificationsModule, PaymentModule],
  providers: [AppointmentsResolver, AppointmentsService],
})
export class AppointmentsModule {}
