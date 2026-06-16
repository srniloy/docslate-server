import { InputType, Field, Float } from '@nestjs/graphql';
import { IsString, IsNumber, IsOptional, Min } from 'class-validator';

@InputType()
export class CreateDoctorProfileInput {
  @Field()
  @IsString()
  specialty: string;

  @Field()
  @IsString()
  qualifications: string;

  @Field(() => Float)
  @IsNumber()
  @Min(0)
  consultationFee: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  bio?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  location?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  yearsExperience?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  photo?: string;
}
