import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsEnum, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Role } from '@prisma/client';

@InputType()
export class RegisterInput {
  @Field()
  @IsString()
  name: string;

  @Field()
  @IsEmail()
  email: string;

  @Field()
  @MinLength(8)
  password: string;

  @Field(() => Role, { defaultValue: Role.PATIENT, nullable: true })
  @IsEnum(Role)
  @IsOptional()
  role?: Role;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  specialty?: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  qualifications?: string;

  @Field({ nullable: true })
  @IsNumber()
  @Min(0)
  @IsOptional()
  consultationFee?: number;
}
