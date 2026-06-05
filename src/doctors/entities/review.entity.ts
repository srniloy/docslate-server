import { Field, ID, ObjectType, registerEnumType, Int } from '@nestjs/graphql';
import { RatingValue } from '@prisma/client';

registerEnumType(RatingValue, { name: 'RatingValue' });

@ObjectType()
export class ReviewType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  doctorId: string;

  @Field(() => ID)
  patientId: string;

  @Field(() => RatingValue)
  rating: RatingValue;

  @Field({ nullable: true })
  comment?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;

  @Field({ nullable: true })
  patientName?: string;
}
