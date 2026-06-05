import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class NotificationType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  userId: string;

  @Field()
  type: string;

  @Field()
  title: string;

  @Field()
  body: string;

  @Field()
  isRead: boolean;

  @Field(() => ID, { nullable: true })
  relatedEntityId?: string;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class NotificationPreferenceType {
  @Field()
  email: boolean;

  @Field()
  sms: boolean;

  @Field()
  push: boolean;
}
