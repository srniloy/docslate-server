import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { DayOfWeek } from '@prisma/client';

registerEnumType(DayOfWeek, { name: 'DayOfWeek' });

@ObjectType()
export class AvailabilityType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  doctorId: string;

  @Field(() => DayOfWeek)
  dayOfWeek: DayOfWeek;

  @Field()
  startTime: string;

  @Field()
  endTime: string;

  @Field()
  slotDuration: number;

  @Field()
  isActive: boolean;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
