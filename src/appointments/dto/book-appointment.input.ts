import { InputType, Field, ID } from '@nestjs/graphql';
import { AppointmentType as ApptKind } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

@InputType()
export class BookAppointmentInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  doctorId: string;

  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  availabilityId: string;

  @Field()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'scheduledDate must be YYYY-MM-DD' })
  scheduledDate: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  startTime: string;

  @Field(() => ApptKind)
  @IsEnum(ApptKind)
  appointmentType: ApptKind;

  @Field(() => ID, { nullable: true })
  @IsString()
  @IsOptional()
  intakeFormId?: string;
}
