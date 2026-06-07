import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TelemedicineService } from './telemedicine.service';
import { TelemedicineResolver } from './telemedicine.resolver';
import { TelemedicineCronService } from './telemedicine-cron.service';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule, NotificationsModule],
  providers: [TelemedicineService, TelemedicineResolver, TelemedicineCronService],
  exports: [TelemedicineService],
})
export class TelemedicineModule {}
