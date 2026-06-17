import { Injectable, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SendMessageInput } from './dto/send-message.input';
import { MessageType, MessageThreadType } from './entities/message.entity';
import { AppointmentStatus } from '@prisma/client';

const ENCRYPTION_KEY = crypto.scryptSync(
  process.env.MESSAGE_ENCRYPTION_SECRET ?? 'docslate-fallback-key-change-in-production',
  'salt',
  32,
);
const ALGORITHM = 'aes-256-gcm';

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decrypt(encrypted: string): string {
  const [ivHex, authTagHex, enc] = encrypted.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(enc, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  // ─── Guards ────────────────────────────────────────────────────────────────

  private async assertParticipation(userId: string, appointmentId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.patientId !== userId && appointment.doctorId !== userId) {
      throw new ForbiddenException('You are not a participant in this appointment');
    }
    return appointment;
  }

  private async assertConfirmedRelationship(userId: string, appointmentId: string) {
    const appointment = await this.assertParticipation(userId, appointmentId);
    const validStatuses: AppointmentStatus[] = [
      AppointmentStatus.CONFIRMED,
      AppointmentStatus.IN_PROGRESS,
      AppointmentStatus.COMPLETED,
    ];
    if (!validStatuses.includes(appointment.status as AppointmentStatus)) {
      throw new ForbiddenException(
        'Messaging is only available for confirmed, in-progress, or completed appointments',
      );
    }
    return appointment;
  }

  // ─── Audit ─────────────────────────────────────────────────────────────────

  private async audit(userId: string, action: string, targetId: string, details?: string) {
    this.logger.log(`[PHI AUDIT] user=${userId} action=${action} target=${targetId} ${details ?? ''}`);
    // In production, persist to an audit_log table
  }

  // ─── Queries ───────────────────────────────────────────────────────────────

  async messageThread(userId: string, appointmentId: string): Promise<MessageType[]> {
    const appointment = await this.assertParticipation(userId, appointmentId);
    await this.audit(userId, 'READ_THREAD', appointmentId);

    const messages = await this.prisma.message.findMany({
      where: { appointmentId },
      include: { sender: { select: { name: true } }, receiver: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((m) => ({
      id: m.id,
      appointmentId: m.appointmentId,
      senderId: m.senderId,
      senderName: m.sender.name,
      receiverId: m.receiverId,
      receiverName: m.receiver.name,
      content: decrypt(m.content),
      attachmentUrl: m.attachmentUrl ?? undefined,
      readAt: m.readAt ?? undefined,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      appointmentStatus: appointment.status,
    }));
  }

  async getReceiverId(userId: string, appointmentId: string): Promise<string | null> {
    try {
      const appointment = await this.assertParticipation(userId, appointmentId);
      return appointment.patientId === userId ? appointment.doctorId : appointment.patientId;
    } catch {
      return null;
    }
  }

  async resolveConversation(userId: string, appointmentId: string): Promise<string> {
    const appointment = await this.prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.patientId !== userId && appointment.doctorId !== userId) {
      throw new ForbiddenException('Access denied');
    }
    const otherId = appointment.patientId === userId ? appointment.doctorId : appointment.patientId;

    const latestMsg = await this.prisma.message.findFirst({
      where: {
        OR: [
          { senderId: userId, receiverId: otherId },
          { senderId: otherId, receiverId: userId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: { appointmentId: true },
    });

    return latestMsg?.appointmentId ?? appointmentId;
  }

  async getReceiverInfo(userId: string, appointmentId: string): Promise<{ id: string; name: string } | null> {
    try {
      const appointment = await this.prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { doctor: { select: { id: true, name: true } }, patient: { select: { id: true, name: true } } },
      });
      if (!appointment) return null;
      if (appointment.patientId !== userId && appointment.doctorId !== userId) return null;
      return appointment.patientId === userId
        ? { id: appointment.doctor.id, name: appointment.doctor.name }
        : { id: appointment.patient.id, name: appointment.patient.name };
    } catch {
      return null;
    }
  }

  async myThreads(userId: string): Promise<MessageThreadType[]> {
    const appointments = await this.prisma.appointment.findMany({
      where: {
        OR: [{ patientId: userId }, { doctorId: userId }],
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS, AppointmentStatus.COMPLETED] },
      },
      include: {
        patient: { select: { id: true, name: true } },
        doctor: { select: { id: true, name: true } },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return appointments.map((a) => {
      const isDoctor = a.doctorId === userId;
      const other = isDoctor ? a.patient : a.doctor;
      const lastMsg = a.messages[0];
      return {
        appointmentId: a.id,
        otherParticipantName: other.name,
        otherParticipantId: other.id,
        lastMessageContent: lastMsg ? decrypt(lastMsg.content).substring(0, 100) : undefined,
        lastMessageAt: lastMsg?.createdAt ?? a.updatedAt,
        appointmentDate: a.scheduledDate,
        status: a.status,
        otherParticipantRole: isDoctor ? 'patient' : 'doctor',
      };
    });
  }

  // ─── Mutations ─────────────────────────────────────────────────────────────

  async sendMessage(userId: string, input: SendMessageInput): Promise<MessageType> {
    const appointment = await this.assertConfirmedRelationship(userId, input.appointmentId);

    const isPatient = appointment.patientId === userId;
    const expectedReceiver = isPatient ? appointment.doctorId : appointment.patientId;
    if (input.receiverId !== expectedReceiver) {
      throw new ForbiddenException('You can only send messages to the other participant in this appointment');
    }

    const encryptedContent = encrypt(input.content);

    const message = await this.prisma.message.create({
      data: {
        appointmentId: input.appointmentId,
        senderId: userId,
        receiverId: input.receiverId,
        content: encryptedContent,
        attachmentUrl: input.attachmentUrl,
      },
      include: { sender: { select: { name: true } }, receiver: { select: { name: true } } },
    });

    // Create notification for receiver
    await this.notificationsService.createAndPublish({
      userId: input.receiverId,
      type: 'NEW_MESSAGE',
      title: 'New Message',
      body: `${message.sender.name} sent you a message`,
      relatedEntityId: input.appointmentId,
    });

    await this.audit(userId, 'SEND_MESSAGE', message.id);

    return {
      id: message.id,
      appointmentId: message.appointmentId,
      senderId: message.senderId,
      senderName: message.sender.name,
      receiverId: message.receiverId,
      receiverName: message.receiver.name,
      content: input.content,
      attachmentUrl: message.attachmentUrl ?? undefined,
      readAt: undefined,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      appointmentStatus: appointment.status,
    };
  }

  async markMessageRead(userId: string, messageId: string): Promise<MessageType> {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        sender: { select: { name: true } },
        receiver: { select: { name: true } },
        appointment: { select: { status: true } },
      },
    });
    if (!message) throw new NotFoundException('Message not found');
    if (message.receiverId !== userId) {
      throw new ForbiddenException('You can only mark messages addressed to you as read');
    }

    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: { readAt: new Date() },
      include: { sender: { select: { name: true } }, receiver: { select: { name: true } } },
    });

    return {
      id: updated.id,
      appointmentId: updated.appointmentId,
      senderId: updated.senderId,
      senderName: updated.sender.name,
      receiverId: updated.receiverId,
      receiverName: updated.receiver.name,
      content: decrypt(updated.content),
      attachmentUrl: updated.attachmentUrl ?? undefined,
      readAt: updated.readAt ?? undefined,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      appointmentStatus: message.appointment.status,
    };
  }

  // ─── File upload URL ───────────────────────────────────────────────────────

  async uploadAttachment(userId: string, filename: string, buffer: Buffer): Promise<string> {
    // In production, upload to S3/cloud storage. For now, return a local path.
    const fs = await import('fs/promises');
    const path = await import('path');
    const uploadDir = path.join(process.cwd(), 'uploads', 'messages');
    await fs.mkdir(uploadDir, { recursive: true });
    const ext = path.extname(filename);
    const safeName = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, safeName);
    await fs.writeFile(filePath, buffer);
    const url = `/uploads/messages/${safeName}`;
    await this.audit(userId, 'UPLOAD_ATTACHMENT', url, filename);
    return url;
  }
}
