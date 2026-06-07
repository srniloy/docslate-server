import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class VideoSessionType {
  @Field()
  meetingRoomUrl: string;

  @Field()
  roomName: string;

  @Field()
  domain: string;
}
