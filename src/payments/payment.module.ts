import { Module } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { PrismaModule } from '../prisma/prisma.module';
import { PaymentService } from './payment.service';
import { PaymentResolver } from './payment.resolver';
import { PaymentController } from './payment.controller';

@Module({
  imports: [PrismaModule],
  providers: [
    PaymentService,
    PaymentResolver,
    { provide: 'PUB_SUB', useFactory: () => new PubSub() },
  ],
  controllers: [PaymentController],
  exports: [PaymentService],
})
export class PaymentModule {}
