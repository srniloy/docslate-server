import { Field, ID, ObjectType, Float, registerEnumType } from '@nestjs/graphql';
import { PaymentStatus } from '@prisma/client';

registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

@ObjectType()
export class PaymentType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  appointmentId: string;

  @Field(() => ID)
  patientId: string;

  @Field(() => ID)
  doctorId: string;

  @Field(() => Float)
  amount: number;

  @Field(() => PaymentStatus)
  status: PaymentStatus;

  @Field({ nullable: true })
  stripePaymentIntentId?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class PaymentIntentType {
  @Field()
  clientSecret: string;

  @Field()
  paymentIntentId: string;
}

@ObjectType()
export class PaymentHistoryType {
  @Field(() => ID)
  id: string;

  @Field(() => Float)
  amount: number;

  @Field(() => PaymentStatus)
  status: PaymentStatus;

  @Field({ nullable: true })
  appointmentDate?: string;

  @Field({ nullable: true })
  patientName?: string;

  @Field()
  createdAt: Date;
}
