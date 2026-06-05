import { InputType, Field, Float } from '@nestjs/graphql';

@InputType()
export class CreateDoctorProfileInput {
  @Field()
  specialty: string;

  @Field()
  qualifications: string;

  @Field(() => Float)
  consultationFee: number;

  @Field({ nullable: true })
  bio?: string;

  @Field({ nullable: true })
  location?: string;

  @Field({ nullable: true })
  licenseNumber?: string;

  @Field({ nullable: true })
  yearsExperience?: number;
}
