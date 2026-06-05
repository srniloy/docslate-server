import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType, NotificationPreferenceType } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    @Inject('PUB_SUB') private pubSub: PubSub,
  ) {}

  async myNotifications(userId: string, limit = 20): Promise<NotificationType[]> {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }) as Promise<NotificationType[]>;
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async createAndPublish(data: {
    userId: string;
    type: string;
    title: string;
    body: string;
    relatedEntityId?: string;
  }): Promise<NotificationType> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        body: data.body,
        relatedEntityId: data.relatedEntityId,
      },
    });
    await this.pubSub.publish('NOTIFICATION_CREATED', { onNotification: notification });
    return notification as NotificationType;
  }

  async markAsRead(id: string, userId: string): Promise<NotificationType> {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) throw new NotFoundException('Notification not found');

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    }) as Promise<NotificationType>;
  }

  async markAllAsRead(userId: string): Promise<boolean> {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return true;
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceType> {
    const prefs = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });
    if (!prefs) {
      return { email: true, sms: false, push: true };
    }
    return { email: prefs.email, sms: prefs.sms, push: prefs.push };
  }

  async updatePreferences(
    userId: string,
    data: { email?: boolean; sms?: boolean; push?: boolean },
  ): Promise<NotificationPreferenceType> {
    const prefs = await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        email: data.email ?? true,
        sms: data.sms ?? false,
        push: data.push ?? true,
      },
      update: {
        ...(data.email !== undefined && { email: data.email }),
        ...(data.sms !== undefined && { sms: data.sms }),
        ...(data.push !== undefined && { push: data.push }),
      },
    });
    return { email: prefs.email, sms: prefs.sms, push: prefs.push };
  }
}
