import { Field, ID, ObjectType, Float } from '@nestjs/graphql';

@ObjectType()
export class MedicationItem {
  @Field()
  name: string;

  @Field()
  dosage: string;

  @Field()
  frequency: string;

  @Field(() => Float)
  durationDays: number;
}

@ObjectType()
export class PrescriptionType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  appointmentId: string;

  @Field(() => ID)
  doctorId: string;

  @Field()
  doctorName: string;

  @Field(() => ID)
  patientId: string;

  @Field()
  patientName: string;

  @Field(() => [MedicationItem])
  medications: MedicationItem[];

  @Field({ nullable: true })
  notes?: string;

  @Field({ nullable: true })
  testResults?: string;

  @Field({ nullable: true })
  identifiedProblem?: string;

  @Field({ nullable: true })
  diagnosis?: string;

  @Field({ nullable: true })
  followUpDate?: Date;

  @Field({ nullable: true })
  referral?: string;

  @Field({ nullable: true })
  followUpInstructions?: string;

  @Field({ nullable: true })
  expiresAt?: Date;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
