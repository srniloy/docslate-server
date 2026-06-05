import { Field, InputType, Int } from '@nestjs/graphql';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

@InputType()
export class SubmitIntakeFormInput {
  @Field(() => [String])
  @IsArray()
  @ArrayNotEmpty()
  symptoms: string[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  symptomsText?: string;

  @Field()
  @IsString()
  duration: string;

  @Field(() => Int)
  @IsInt()
  @Min(1)
  @Max(10)
  severity: number;

  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  medicalHistory?: string[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  medicalHistoryText?: string;

  /** If provided, the result is persisted to the IntakeForm record for this appointment. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  appointmentId?: string;

  /** Required when appointmentId is supplied, so the record can link to the doctor. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  doctorId?: string;
}
