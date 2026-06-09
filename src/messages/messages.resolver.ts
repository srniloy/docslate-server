import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { MessagesService } from './messages.service';
import { MessageType, MessageThreadType, ParticipantInfo } from './entities/message.entity';
import { SendMessageInput } from './dto/send-message.input';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class MessagesResolver {
  constructor(private messagesService: MessagesService) {}

  @Query(() => ParticipantInfo, { nullable: true })
  @UseGuards(GqlAuthGuard)
  async threadReceiver(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<ParticipantInfo | null> {
    return this.messagesService.getReceiverInfo(user.id, appointmentId);
  }

  @Query(() => ID)
  @UseGuards(GqlAuthGuard)
  async resolveConversation(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<string> {
    return this.messagesService.resolveConversation(user.id, appointmentId);
  }

  @Query(() => [MessageType])
  @UseGuards(GqlAuthGuard)
  async messageThread(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<MessageType[]> {
    return this.messagesService.messageThread(user.id, appointmentId);
  }

  @Query(() => [MessageThreadType])
  @UseGuards(GqlAuthGuard)
  async myMessageThreads(@CurrentUser() user: any): Promise<MessageThreadType[]> {
    return this.messagesService.myThreads(user.id);
  }

  @Mutation(() => MessageType)
  @UseGuards(GqlAuthGuard)
  async sendMessage(
    @CurrentUser() user: any,
    @Args('input') input: SendMessageInput,
  ): Promise<MessageType> {
    return this.messagesService.sendMessage(user.id, input);
  }

  @Mutation(() => MessageType)
  @UseGuards(GqlAuthGuard)
  async markMessageRead(
    @CurrentUser() user: any,
    @Args('messageId', { type: () => ID }) messageId: string,
  ): Promise<MessageType> {
    return this.messagesService.markMessageRead(user.id, messageId);
  }

  @Mutation(() => String)
  @UseGuards(GqlAuthGuard)
  async uploadMessageAttachment(
    @CurrentUser() user: any,
    @Args('filename') filename: string,
    @Args('buffer') buffer: string,
  ): Promise<string> {
    return this.messagesService.uploadAttachment(user.id, filename, Buffer.from(buffer, 'base64'));
  }
}
