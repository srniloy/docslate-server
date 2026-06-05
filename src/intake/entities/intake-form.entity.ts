import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { UrgencyLevel } from '@prisma/client';

registerEnumType(UrgencyLevel, { name: 'UrgencyLevel' });

@ObjectType()
export class IntakeFormResultType {
  /** Null when the result was not persisted (no appointmentId supplied). */
  @Field(() => ID, { nullable: true })
  id?: string;

  @Field(() => UrgencyLevel)
  urgencyLevel: UrgencyLevel;

  @Field(() => [String])
  recommendedNextSteps: string[];

  @Field()
  aiSummary: string;

  @Field()
  disclaimer: string;

  @Field({ nullable: true })
  createdAt?: Date;
}

@ObjectType()
export class IntakeFormType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  appointmentId: string;

  @Field(() => ID)
  patientId: string;

  @Field(() => ID)
  doctorId: string;

  @Field()
  symptoms: string;

  @Field({ nullable: true })
  duration?: string;

  @Field({ nullable: true })
  severity?: string;

  @Field({ nullable: true })
  relevantHistory?: string;

  @Field(() => UrgencyLevel, { nullable: true })
  urgencyLevel?: UrgencyLevel;

  @Field({ nullable: true })
  aiSummary?: string;

  @Field({ nullable: true })
  disclaimer?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
