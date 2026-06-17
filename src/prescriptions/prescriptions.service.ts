import { Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IssuePrescriptionInput, UpdatePrescriptionInput } from './dto/prescription.input';
import { PrescriptionType, MedicationItem } from './entities/prescription.entity';
import { Prisma } from '@prisma/client';

type PrescriptionWithRelations = Prisma.PrescriptionGetPayload<{
  include: { doctor: { select: { name: true } }; patient: { select: { name: true } } };
}>;

function toPrescriptionType(raw: PrescriptionWithRelations): PrescriptionType {
  return {
    id: raw.id,
    appointmentId: raw.appointmentId,
    doctorId: raw.doctorId,
    doctorName: raw.doctor.name,
    patientId: raw.patientId,
    patientName: raw.patient.name,
    medications: raw.medications as unknown as MedicationItem[],
    notes: raw.notes ?? undefined,
    testResults: raw.testResults ?? undefined,
    identifiedProblem: raw.identifiedProblem ?? undefined,
    diagnosis: raw.diagnosis ?? undefined,
    followUpDate: raw.followUpDate ?? undefined,
    referral: raw.referral ?? undefined,
    followUpInstructions: raw.followUpInstructions ?? undefined,
    expiresAt: raw.expiresAt ?? undefined,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

@Injectable()
export class PrescriptionsService {
  private readonly logger = new Logger(PrescriptionsService.name);

  constructor(private prisma: PrismaService) {}

  async issuePrescription(doctorId: string, input: IssuePrescriptionInput): Promise<PrescriptionType> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: input.appointmentId },
      include: { patient: { select: { name: true } }, doctor: { select: { name: true } } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.doctorId !== doctorId) throw new ForbiddenException('Access denied');
    if (appointment.status !== 'IN_PROGRESS' && appointment.status !== 'COMPLETED') {
      throw new BadRequestException('Can only issue prescription for in-progress or completed appointments');
    }

    // Auto-expire any existing active prescriptions for this patient+doctor pair
    const now = new Date();
    await this.prisma.prescription.updateMany({
      where: {
        doctorId,
        patientId: appointment.patientId,
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
        ],
      },
      data: { expiresAt: now },
    });

    const prescription = await this.prisma.prescription.create({
      data: {
        appointmentId: input.appointmentId,
        doctorId,
        patientId: appointment.patientId,
        medications: input.medications as any,
        notes: input.notes,
        testResults: input.testResults,
        identifiedProblem: input.identifiedProblem,
        diagnosis: input.diagnosis,
        followUpDate: input.followUpDate ? new Date(input.followUpDate) : undefined,
        referral: input.referral,
        followUpInstructions: input.followUpInstructions,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
      },
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
    });

    this.logger.log(`Prescription ${prescription.id} issued by doctor ${doctorId}`);
    return toPrescriptionType(prescription);
  }

  async myPrescriptions(patientId: string, activeOnly?: boolean): Promise<PrescriptionType[]> {
    const now = new Date();
    const where: any = { patientId };
    if (activeOnly) {
      where.OR = [
        { expiresAt: null },
        { expiresAt: { gte: now } },
      ];
    }

    const prescriptions = await this.prisma.prescription.findMany({
      where,
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return prescriptions.map(toPrescriptionType);
  }

  async updatePrescription(doctorId: string, input: UpdatePrescriptionInput): Promise<PrescriptionType> {
    const existing = await this.prisma.prescription.findUnique({
      where: { id: input.id },
    });
    if (!existing) throw new NotFoundException('Prescription not found');
    if (existing.doctorId !== doctorId) throw new ForbiddenException('Access denied');

    const now = new Date();
    if (existing.expiresAt && existing.expiresAt <= now) {
      throw new BadRequestException('Cannot edit an expired prescription');
    }

    const appointment = await this.prisma.appointment.findUnique({
      where: { id: existing.appointmentId },
      select: { status: true },
    });
    if (appointment && appointment.status !== 'IN_PROGRESS' && appointment.status !== 'COMPLETED') {
      throw new BadRequestException('Can only update prescription for in-progress or completed appointments');
    }

    const updated = await this.prisma.prescription.update({
      where: { id: input.id },
      data: {
        medications: input.medications as any,
        notes: input.notes,
        testResults: input.testResults,
        identifiedProblem: input.identifiedProblem,
        diagnosis: input.diagnosis,
        followUpDate: input.followUpDate ? new Date(input.followUpDate) : undefined,
        referral: input.referral,
        followUpInstructions: input.followUpInstructions,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
      },
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
    });

    this.logger.log(`Prescription ${updated.id} updated by doctor ${doctorId}`);
    return toPrescriptionType(updated);
  }

  async doctorIssuedPrescriptions(doctorId: string, activeOnly?: boolean): Promise<PrescriptionType[]> {
    const now = new Date();
    const where: any = { doctorId };
    if (activeOnly) {
      where.OR = [
        { expiresAt: null },
        { expiresAt: { gte: now } },
      ];
    }

    const prescriptions = await this.prisma.prescription.findMany({
      where,
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return prescriptions.map(toPrescriptionType);
  }

  async appointmentPrescriptions(appointmentId: string, userId: string): Promise<PrescriptionType[]> {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { patientId: true, doctorId: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const isOwner = appointment.patientId === userId || appointment.doctorId === userId;
    if (!isOwner) throw new ForbiddenException('Access denied');

    const prescriptions = await this.prisma.prescription.findMany({
      where: { appointmentId },
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return prescriptions.map(toPrescriptionType);
  }

  async doctorPatientPrescriptions(doctorId: string, patientId: string): Promise<PrescriptionType[]> {
    // Verify the doctor has an appointment with this patient
    const hasAppointment = await this.prisma.appointment.findFirst({
      where: { doctorId, patientId },
    });
    if (!hasAppointment) {
      throw new ForbiddenException('You do not have an appointment with this patient');
    }

    // Return ALL prescriptions for the patient, from any doctor
    const prescriptions = await this.prisma.prescription.findMany({
      where: { patientId },
      include: { doctor: { select: { name: true } }, patient: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return prescriptions.map(toPrescriptionType);
  }

  async downloadPrescription(id: string, userId: string): Promise<string> {
    const prescription = await this.prisma.prescription.findUnique({
      where: { id },
      include: {
        doctor: { select: { name: true } },
        patient: { select: { name: true } },
        appointment: { select: { scheduledDate: true } },
      },
    });
    if (!prescription) throw new NotFoundException('Prescription not found');

    const isOwner = prescription.patientId === userId || prescription.doctorId === userId;
    if (!isOwner) throw new ForbiddenException('Access denied');

    const meds = prescription.medications as unknown as MedicationItem[];
    const medRows = meds
      .map((m) => `<tr><td>${m.name}</td><td>${m.dosage}</td><td>${m.frequency}</td><td>${m.durationDays} days</td></tr>`)
      .join('');

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Prescription</title>
<style>
  body { font-family: Arial, sans-serif; padding: 40px; }
  h1 { color: #2563eb; }
  .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
  table { width: 100%; border-collapse: collapse; margin: 20px 0; }
  th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
  th { background: #f3f4f6; }
  .notes { margin-top: 20px; padding: 15px; background: #f9fafb; border-radius: 8px; }
  .footer { margin-top: 40px; font-size: 12px; color: #6b7280; }
</style></head><body>
<h1>Prescription</h1>
<div class="header">
  <div><strong>Patient:</strong> ${prescription.patient.name}</div>
  <div><strong>Date:</strong> ${prescription.createdAt.toISOString().split('T')[0]}</div>
</div>
<div class="header">
  <div><strong>Doctor:</strong> ${prescription.doctor.name}</div>
  <div><strong>Appointment:</strong> ${prescription.appointment.scheduledDate}</div>
</div>
<table><thead><tr><th>Medication</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead><tbody>${medRows}</tbody></table>
${prescription.notes ? `<div class="notes"><strong>Notes:</strong><p>${prescription.notes}</p></div>` : ''}
${prescription.expiresAt ? `<p><strong>Expires:</strong> ${prescription.expiresAt.toISOString().split('T')[0]}</p>` : ''}
<div class="footer">This is a computer-generated prescription. Digital signature: ${prescription.id}</div>
</body></html>`;

    return Buffer.from(html).toString('base64');
  }
}
