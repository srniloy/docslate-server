import { Resolver, Mutation, Subscription, Args, ID } from '@nestjs/graphql';
import { Inject, UseGuards } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { Role } from '@prisma/client';
import { TelemedicineService } from './telemedicine.service';
import { VideoSessionType } from './entities/video-session.entity';
import { ParticipantEvent } from './entities/participant-event.entity';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class TelemedicineResolver {
  constructor(
    private telemedicineService: TelemedicineService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {}

  @Mutation(() => VideoSessionType)
  @UseGuards(GqlAuthGuard)
  async joinVideoSession(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<VideoSessionType> {
    return this.telemedicineService.joinVideoSession(
      appointmentId,
      user.id,
      user.role as Role,
    );
  }

  @Subscription(() => ParticipantEvent, {
    filter: (payload: { onParticipantJoined: ParticipantEvent }, variables: { appointmentId: string }) => {
      return payload.onParticipantJoined.appointmentId === variables.appointmentId;
    },
  })
  @UseGuards(GqlAuthGuard)
  onParticipantJoined(
    @Args('appointmentId', { type: () => ID }) _appointmentId: string,
  ): AsyncIterator<ParticipantEvent> {
    return this.pubSub.asyncIterator(`PARTICIPANT_EVENT_${_appointmentId}`);
  }
}
