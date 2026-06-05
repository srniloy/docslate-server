import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID, IsString, IsOptional, MinLength } from 'class-validator';

@InputType()
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  appointmentId: string;

  @Field(() => ID)
  @IsUUID()
  receiverId: string;

  @Field()
  @IsString()
  @MinLength(1)
  content: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  attachmentUrl?: string;
}
