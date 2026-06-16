import { Field, InputType } from '@nestjs/graphql';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

@InputType()
export class SubmitDoctorApplicationInput {
  @Field()
  @IsString()
  specialty: string;

  @Field()
  @IsString()
  qualifications: string;

  @Field()
  @IsNumber()
  @Min(0)
  consultationFee: number;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  licenseNumber?: string;

  @Field({ nullable: true })
  @IsNumber()
  @Min(0)
  @IsOptional()
  yearsExperience?: number;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  bio?: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  location?: string;
}
