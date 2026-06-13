import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PatientDocumentsService {
  private readonly logger = new Logger(PatientDocumentsService.name);
  private readonly appUrl: string;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    this.appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';
  }

  async upload(
    patientId: string,
    file: any,
    documentDate: string,
    appointmentId?: string,
    description?: string,
  ) {
    const doc = await this.prisma.patientDocument.create({
      data: {
        patientId,
        appointmentId: appointmentId ?? null,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        documentDate,
        description,
      },
    });

    this.logger.log(`Document ${doc.id} uploaded by patient ${patientId}`);
    return this.toType(doc);
  }

  async findByPatient(patientId: string, userId: string) {
    if (patientId !== userId) throw new ForbiddenException('Access denied');
    return this.findByPatientId(patientId);
  }

  async findByPatientId(patientId: string) {
    const docs = await this.prisma.patientDocument.findMany({
      where: { patientId },
      orderBy: { documentDate: 'desc' },
    });
    return docs.map((d) => this.toType(d));
  }

  async findByAppointment(appointmentId: string, userId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { patientId: true, doctorId: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    const isOwner = appointment.patientId === userId || appointment.doctorId === userId;
    if (!isOwner) throw new ForbiddenException('Access denied');

    const docs = await this.prisma.patientDocument.findMany({
      where: { appointmentId },
      orderBy: { documentDate: 'desc' },
    });
    return docs.map((d) => this.toType(d));
  }

  async findByAppointmentPatient(appointmentId: string, userId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { patientId: true, doctorId: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    const isOwner = appointment.patientId === userId || appointment.doctorId === userId;
    if (!isOwner) throw new ForbiddenException('Access denied');

    const docs = await this.prisma.patientDocument.findMany({
      where: { patientId: appointment.patientId },
      orderBy: { documentDate: 'desc' },
    });
    return docs.map((d) => this.toType(d));
  }

  async delete(id: string, userId: string) {
    const doc = await this.prisma.patientDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException('Document not found');
    if (doc.patientId !== userId) throw new ForbiddenException('Access denied');

    await this.prisma.patientDocument.delete({ where: { id } });
    this.logger.log(`Document ${id} deleted by patient ${userId}`);
    return true;
  }

  private toType(doc: any) {
    return {
      id: doc.id,
      patientId: doc.patientId,
      appointmentId: doc.appointmentId ?? undefined,
      fileName: doc.fileName,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      fileSize: doc.fileSize,
      documentDate: doc.documentDate,
      description: doc.description ?? undefined,
      createdAt: doc.createdAt,
      fileUrl: `${this.appUrl}/uploads/documents/${doc.fileName}`,
    };
  }
}
