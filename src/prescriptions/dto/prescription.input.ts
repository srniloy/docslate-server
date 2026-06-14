import { InputType, Field, ID, Float } from '@nestjs/graphql';

@InputType()
export class MedicationInput {
  @Field()
  name: string;

  @Field()
  dosage: string;

  @Field()
  frequency: string;

  @Field(() => Float)
  durationDays: number;
}

@InputType()
export class IssuePrescriptionInput {
  @Field(() => ID)
  appointmentId: string;

  @Field(() => [MedicationInput])
  medications: MedicationInput[];

  @Field({ nullable: true })
  notes?: string;

  @Field({ nullable: true })
  testResults?: string;

  @Field({ nullable: true })
  identifiedProblem?: string;

  @Field({ nullable: true })
  diagnosis?: string;

  @Field({ nullable: true })
  followUpDate?: string;

  @Field({ nullable: true })
  referral?: string;

  @Field({ nullable: true })
  followUpInstructions?: string;

  @Field({ nullable: true })
  expiresAt?: string;
}

@InputType()
export class UpdatePrescriptionInput {
  @Field(() => ID)
  id: string;

  @Field(() => [MedicationInput])
  medications: MedicationInput[];

  @Field({ nullable: true })
  notes?: string;

  @Field({ nullable: true })
  testResults?: string;

  @Field({ nullable: true })
  identifiedProblem?: string;

  @Field({ nullable: true })
  diagnosis?: string;

  @Field({ nullable: true })
  followUpDate?: string;

  @Field({ nullable: true })
  referral?: string;

  @Field({ nullable: true })
  followUpInstructions?: string;

  @Field({ nullable: true })
  expiresAt?: string;
}
