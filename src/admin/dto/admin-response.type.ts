import { Field, ID, ObjectType, Int, Float, registerEnumType } from '@nestjs/graphql';
import { Role } from '@prisma/client';

registerEnumType(Role, { name: 'Role' });

@ObjectType()
export class AdminUserType {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;

  @Field()
  email: string;

  @Field(() => Role)
  role: Role;

  @Field()
  isActive: boolean;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AdminUsersResponse {
  @Field(() => [AdminUserType])
  users: AdminUserType[];

  @Field(() => Int)
  totalPages: number;

  @Field(() => Int)
  totalCount: number;
}

@ObjectType()
export class DoctorApplicationType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  userId: string;

  @Field()
  userName: string;

  @Field()
  userEmail: string;

  @Field({ nullable: true })
  specialty?: string;

  @Field({ nullable: true })
  licenseNumber?: string;

  @Field({ nullable: true })
  qualifications?: string;

  @Field()
  status: string;

  @Field({ nullable: true })
  rejectionReason?: string;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class DoctorApplicationsResponse {
  @Field(() => [DoctorApplicationType])
  applications: DoctorApplicationType[];

  @Field(() => Int)
  totalPages: number;

  @Field(() => Int)
  totalCount: number;
}

@ObjectType()
export class DailyAppointmentCount {
  @Field()
  date: string;

  @Field(() => Int)
  count: number;
}

@ObjectType()
export class MonthlyAppointmentCount {
  @Field()
  month: string;

  @Field(() => Int)
  count: number;
}

@ObjectType()
export class ReviewResultType {
  @Field(() => ID)
  id: string;

  @Field()
  status: string;

  @Field({ nullable: true })
  rejectionReason?: string;
}

@ObjectType()
export class AdminAnalyticsType {
  @Field(() => Int)
  totalAppointments: number;

  @Field(() => Int)
  activeUsers: number;

  @Field(() => Float)
  totalRevenue: number;

  @Field(() => [DailyAppointmentCount])
  dailyAppointments: DailyAppointmentCount[];

  @Field(() => [MonthlyAppointmentCount])
  monthlyAppointments: MonthlyAppointmentCount[];
}
