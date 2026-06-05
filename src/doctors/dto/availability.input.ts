import { InputType, Field, Float, Int } from '@nestjs/graphql';
import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import type { DayOfWeek } from '@prisma/client';

@InputType()
export class CreateAvailabilityInput {
  @Field()
  @IsString()
  dayOfWeek: DayOfWeek;

  @Field()
  @IsString()
  startTime: string;

  @Field()
  @IsString()
  endTime: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  slotDuration?: number;
}

@InputType()
export class DoctorSearchFiltersInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  specialty?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  location?: string;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxFee?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  availableOnDay?: string;
}
