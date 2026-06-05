import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MessagesService } from './messages.service';
import { SendMessageInput } from './dto/send-message.input';

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

@WebSocketGateway({
  cors: { origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173', credentials: true },
  namespace: '/messages',
})
export class MessagesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MessagesGateway.name);
  private onlineUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>

  constructor(
    private jwtService: JwtService,
    private messagesService: MessagesService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth?.token ?? client.handshake.query?.token;
      if (!token) throw new UnauthorizedException('No token provided');

      const payload = await this.jwtService.verifyAsync(token as string);
      client.userId = payload.sub;

      // Track online status
      if (!this.onlineUsers.has(payload.sub)) {
        this.onlineUsers.set(payload.sub, new Set());
      }
      this.onlineUsers.get(payload.sub)!.add(client.id);

      // Join personal room for direct messages
      client.join(`user:${payload.sub}`);

      this.logger.log(`Socket connected: user=${payload.sub} socket=${client.id}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    if (client.userId) {
      const sockets = this.onlineUsers.get(client.userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.onlineUsers.delete(client.userId);
        }
      }
      this.logger.log(`Socket disconnected: user=${client.userId} socket=${client.id}`);
    }
  }

  @SubscribeMessage('join:appointment')
  handleJoinAppointment(client: AuthenticatedSocket, appointmentId: string) {
    client.join(`appointment:${appointmentId}`);
  }

  @SubscribeMessage('leave:appointment')
  handleLeaveAppointment(client: AuthenticatedSocket, appointmentId: string) {
    client.leave(`appointment:${appointmentId}`);
  }

  @SubscribeMessage('message:send')
  async handleMessage(client: AuthenticatedSocket, payload: SendMessageInput) {
    if (!client.userId) return;

    try {
      const message = await this.messagesService.sendMessage(client.userId, {
        appointmentId: payload.appointmentId,
        receiverId: payload.receiverId,
        content: payload.content,
        attachmentUrl: payload.attachmentUrl,
      });

      // Broadcast to the appointment room
      this.server.to(`appointment:${payload.appointmentId}`).emit('message:new', message);

      // Also send directly to the receiver's personal room (in case they haven't joined the appointment room)
      this.server.to(`user:${payload.receiverId}`).emit('message:new', message);
    } catch (err) {
      client.emit('message:error', { error: (err as Error).message });
    }
  }

  @SubscribeMessage('message:read')
  async handleMarkRead(client: AuthenticatedSocket, messageId: string) {
    if (!client.userId) return;

    try {
      const updated = await this.messagesService.markMessageRead(client.userId, messageId);
      this.server.to(`appointment:${updated.appointmentId}`).emit('message:read', updated);
    } catch (err) {
      client.emit('message:error', { error: (err as Error).message });
    }
  }

  @SubscribeMessage('typing:start')
  handleTypingStart(client: AuthenticatedSocket, data: { appointmentId: string }) {
    if (!client.userId) return;
    client.to(`appointment:${data.appointmentId}`).emit('typing:start', { userId: client.userId });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(client: AuthenticatedSocket, data: { appointmentId: string }) {
    if (!client.userId) return;
    client.to(`appointment:${data.appointmentId}`).emit('typing:stop', { userId: client.userId });
  }
}
