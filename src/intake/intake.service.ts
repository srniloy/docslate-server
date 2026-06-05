import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';
import { SubmitIntakeFormInput } from './dto/submit-intake.input';
import { IntakeFormResultType, IntakeFormType } from './entities/intake-form.entity';
import { Role } from '@prisma/client';

@Injectable()
export class IntakeService {
  private readonly logger = new Logger(IntakeService.name);

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
  ) {}

  async submitIntakeForm(
    patientId: string,
    input: SubmitIntakeFormInput,
  ): Promise<IntakeFormResultType> {
    const analysis = await this.ai.analyzeIntake(input);

    // Persist when an appointmentId is provided (linked booking flow)
    if (input.appointmentId) {
      const appointment = await this.prisma.appointment.findUnique({
        where: { id: input.appointmentId },
      });

      if (!appointment) throw new NotFoundException('Appointment not found');
      if (appointment.patientId !== patientId) {
        throw new ForbiddenException('You do not own this appointment');
      }

      const symptomsText = [
        ...input.symptoms,
        input.symptomsText ? `Additional: ${input.symptomsText}` : '',
      ]
        .filter(Boolean)
        .join('; ');

      const historyText = [
        ...(input.medicalHistory ?? []),
        input.medicalHistoryText ? `Notes: ${input.medicalHistoryText}` : '',
      ]
        .filter(Boolean)
        .join('; ');

      const stored = await this.prisma.intakeForm.upsert({
        where: { appointmentId: input.appointmentId },
        create: {
          appointmentId: input.appointmentId,
          patientId,
          doctorId: input.doctorId ?? appointment.doctorId,
          symptoms: symptomsText,
          duration: input.duration,
          severity: String(input.severity),
          relevantHistory: historyText || null,
          urgencyLevel: analysis.urgencyLevel,
          aiSummary: analysis.aiSummary,
          disclaimer: analysis.disclaimer,
        },
        update: {
          symptoms: symptomsText,
          duration: input.duration,
          severity: String(input.severity),
          relevantHistory: historyText || null,
          urgencyLevel: analysis.urgencyLevel,
          aiSummary: analysis.aiSummary,
          disclaimer: analysis.disclaimer,
        },
      });

      return {
        id: stored.id,
        urgencyLevel: analysis.urgencyLevel,
        recommendedNextSteps: analysis.recommendedNextSteps,
        aiSummary: analysis.aiSummary,
        disclaimer: analysis.disclaimer,
        createdAt: stored.createdAt,
      };
    }

    // Standalone analysis — return result without persisting
    return {
      urgencyLevel: analysis.urgencyLevel,
      recommendedNextSteps: analysis.recommendedNextSteps,
      aiSummary: analysis.aiSummary,
      disclaimer: analysis.disclaimer,
    };
  }

  async getIntakeForm(
    appointmentId: string,
    requesterId: string,
    requesterRole: Role,
  ): Promise<IntakeFormType> {
    const form = await this.prisma.intakeForm.findUnique({
      where: { appointmentId },
    });

    if (!form) throw new NotFoundException('Intake form not found');

    const isOwner = form.patientId === requesterId;
    const isAssignedDoctor = form.doctorId === requesterId;
    const isAdmin = requesterRole === Role.ADMIN;

    if (!isOwner && !isAssignedDoctor && !isAdmin) {
      throw new ForbiddenException('You do not have access to this intake form');
    }

    return form as IntakeFormType;
  }

  async getIntakeFormsByPatient(patientId: string): Promise<IntakeFormType[]> {
    const forms = await this.prisma.intakeForm.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
    });
    return forms as IntakeFormType[];
  }
}
