import { Field, ID, ObjectType, Float } from '@nestjs/graphql';
import { AvailabilityType } from './availability.entity';
import { ReviewType } from './review.entity';

@ObjectType()
export class DoctorProfileType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  userId: string;

  @Field({ nullable: true })
  specialty?: string;

  @Field({ nullable: true })
  qualifications?: string;

  @Field(() => Float, { nullable: true })
  consultationFee?: number;

  @Field({ nullable: true })
  bio?: string;

  @Field({ nullable: true })
  location?: string;

  @Field(() => Float)
  averageRating: number;

  @Field()
  totalReviews: number;

  @Field({ nullable: true })
  licenseNumber?: string;

  @Field({ nullable: true })
  yearsExperience?: number;

  @Field({ nullable: true })
  photo?: string;

  @Field()
  isVerified: boolean;

  @Field({ nullable: true })
  verifiedAt?: Date;

  @Field()
  applicationStatus: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;

  @Field(() => [AvailabilityType], { nullable: true })
  availabilities?: AvailabilityType[];

  @Field(() => [ReviewType], { nullable: true })
  reviews?: ReviewType[];
}

@ObjectType()
export class DoctorWithUserType extends DoctorProfileType {
  @Field()
  name: string;

  @Field()
  email: string;

  @Field()
  isActive: boolean;
}
