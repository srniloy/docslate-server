import { Resolver, Mutation, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PaymentService } from './payment.service';
import { PaymentType, PaymentIntentType, PaymentHistoryType } from './entities/payment.entity';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class PaymentResolver {
  constructor(private paymentService: PaymentService) {}

  @Mutation(() => PaymentIntentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async createPaymentIntent(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<PaymentIntentType> {
    return this.paymentService.createPaymentIntent(appointmentId, user.id);
  }

  @Mutation(() => String)
  @UseGuards(GqlAuthGuard)
  async refundPayment(
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<string> {
    return this.paymentService.refundPayment(appointmentId);
  }

  @Query(() => [PaymentHistoryType])
  @UseGuards(GqlAuthGuard)
  async paymentHistory(@CurrentUser() user: any): Promise<PaymentHistoryType[]> {
    return this.paymentService.paymentHistory(user.id, user.role as Role);
  }
}
