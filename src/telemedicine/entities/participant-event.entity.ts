import { Field, ObjectType, ID, registerEnumType } from '@nestjs/graphql';

export enum ParticipantEventKind {
  JOINED = 'JOINED',
  LEFT = 'LEFT',
}

registerEnumType(ParticipantEventKind, { name: 'ParticipantEventKind' });

@ObjectType()
export class ParticipantEvent {
  @Field(() => ID)
  appointmentId: string;

  @Field(() => ID)
  userId: string;

  @Field()
  userName: string;

  @Field()
  role: string;

  @Field(() => ParticipantEventKind)
  event: ParticipantEventKind;
}
