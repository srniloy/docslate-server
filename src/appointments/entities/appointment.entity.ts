import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { AppointmentType as ApptKind, AppointmentStatus } from '@prisma/client';

registerEnumType(AppointmentStatus, { name: 'AppointmentStatus' });
registerEnumType(ApptKind, { name: 'AppointmentKind' });

@ObjectType()
export class AppointmentType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  doctorId: string;

  @Field({ nullable: true })
  doctorName?: string;

  @Field({ nullable: true })
  doctorSpecialty?: string;

  @Field(() => ID)
  patientId: string;

  @Field({ nullable: true })
  patientName?: string;

  @Field(() => ApptKind)
  appointmentType: ApptKind;

  @Field()
  scheduledDate: string;

  @Field()
  startTime: string;

  @Field()
  endTime: string;

  @Field(() => AppointmentStatus)
  status: AppointmentStatus;

  @Field({ nullable: true })
  consultationNotes?: string;

  @Field(() => ID, { nullable: true })
  intakeFormId?: string;

  @Field({ nullable: true })
  paymentStatus?: string;

  @Field({ nullable: true })
  meetingRoomUrl?: string;

  @Field({ nullable: true })
  meetingRoomToken?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
