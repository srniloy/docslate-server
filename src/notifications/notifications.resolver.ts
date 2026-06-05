import { Resolver, Query, Mutation, Subscription, Args, Int, ID } from '@nestjs/graphql';
import { Inject, UseGuards } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { NotificationsService } from './notifications.service';
import { NotificationType, NotificationPreferenceType } from './entities/notification.entity';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class NotificationsResolver {
  constructor(
    private notificationsService: NotificationsService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {}

  @Query(() => [NotificationType])
  @UseGuards(GqlAuthGuard)
  async myNotifications(
    @CurrentUser() user: any,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 20 }) limit: number,
  ): Promise<NotificationType[]> {
    return this.notificationsService.myNotifications(user.id, limit);
  }

  @Query(() => Int)
  @UseGuards(GqlAuthGuard)
  async unreadNotificationsCount(@CurrentUser() user: any): Promise<number> {
    return this.notificationsService.unreadCount(user.id);
  }

  @Mutation(() => NotificationType)
  @UseGuards(GqlAuthGuard)
  async markNotificationAsRead(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<NotificationType> {
    return this.notificationsService.markAsRead(id, user.id);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard)
  async markAllNotificationsAsRead(@CurrentUser() user: any): Promise<boolean> {
    return this.notificationsService.markAllAsRead(user.id);
  }

  @Query(() => NotificationPreferenceType)
  @UseGuards(GqlAuthGuard)
  async myNotificationPreferences(@CurrentUser() user: any): Promise<NotificationPreferenceType> {
    return this.notificationsService.getPreferences(user.id);
  }

  @Mutation(() => NotificationPreferenceType)
  @UseGuards(GqlAuthGuard)
  async updateNotificationPreferences(
    @CurrentUser() user: any,
    @Args('email', { type: () => Boolean, nullable: true }) email?: boolean,
    @Args('sms', { type: () => Boolean, nullable: true }) sms?: boolean,
    @Args('push', { type: () => Boolean, nullable: true }) push?: boolean,
  ): Promise<NotificationPreferenceType> {
    return this.notificationsService.updatePreferences(user.id, { email, sms, push });
  }

  @Subscription(() => NotificationType, {
    filter: (payload: { onNotification: NotificationType }, variables: { userId: string }) =>
      payload.onNotification.userId === variables.userId,
  })
  @UseGuards(GqlAuthGuard)
  onNotification(@CurrentUser() user: any): AsyncIterator<NotificationType> {
    return this.pubSub.asyncIterator('NOTIFICATION_CREATED');
  }
}
