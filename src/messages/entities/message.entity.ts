import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class MessageType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  appointmentId: string;

  @Field(() => ID)
  senderId: string;

  @Field()
  senderName: string;

  @Field(() => ID)
  receiverId: string;

  @Field()
  receiverName: string;

  @Field()
  content: string;

  @Field({ nullable: true })
  attachmentUrl?: string;

  @Field({ nullable: true })
  readAt?: Date;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;

  @Field({ nullable: true })
  appointmentStatus?: string;
}

@ObjectType()
export class ParticipantInfo {
  @Field(() => ID)
  id: string;

  @Field()
  name: string;
}

@ObjectType()
export class MessageThreadType {
  @Field(() => ID)
  appointmentId: string;

  @Field()
  otherParticipantName: string;

  @Field()
  otherParticipantId: string;

  @Field({ nullable: true })
  lastMessageContent?: string;

  @Field({ nullable: true })
  lastMessageAt?: Date;

  @Field()
  appointmentDate: string;

  @Field()
  status: string;

  @Field(() => ID)
  otherParticipantRole: string;
}
