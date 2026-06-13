import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from '../prisma/prisma.module';
import { PrescriptionsService } from './prescriptions.service';
import { PrescriptionsResolver } from './prescriptions.resolver';
import { PrescriptionsCron } from './prescriptions.cron';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule],
  providers: [PrescriptionsService, PrescriptionsResolver, PrescriptionsCron],
})
export class PrescriptionsModule {}
