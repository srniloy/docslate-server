import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PubSub } from 'graphql-subscriptions';
import { PrismaModule } from '../prisma/prisma.module';
import { EmailService } from './email.service';
import { NotificationsService } from './notifications.service';
import { NotificationsResolver } from './notifications.resolver';
import { RemindersService } from './reminders.service';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule],
  providers: [
    EmailService,
    NotificationsService,
    NotificationsResolver,
    RemindersService,
    { provide: 'PUB_SUB', useFactory: () => new PubSub() },
  ],
  exports: [EmailService, NotificationsService, 'PUB_SUB'],
})
export class NotificationsModule {}
