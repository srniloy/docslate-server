import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class DoctorStatsType {
  @Field(() => Int)
  totalAppointments: number;

  @Field(() => Int)
  pendingCount: number;

  @Field(() => Int)
  confirmedCount: number;

  @Field(() => Int)
  completedCount: number;

  @Field(() => Int)
  cancelledCount: number;

  @Field(() => Int)
  todayCount: number;

  @Field(() => Int)
  thisWeekCount: number;

  @Field(() => Int)
  totalUniquePatients: number;
}

@ObjectType()
export class DoctorEarningsType {
  @Field(() => Float)
  totalEarnings: number;

  @Field(() => Float)
  thisMonthEarnings: number;

  @Field(() => [EarningsBreakdown])
  breakdown: EarningsBreakdown[];
}

@ObjectType()
export class EarningsBreakdown {
  @Field()
  appointmentId: string;

  @Field()
  patientName: string;

  @Field()
  scheduledDate: string;

  @Field()
  amount: number;

  @Field()
  status: string;
}
