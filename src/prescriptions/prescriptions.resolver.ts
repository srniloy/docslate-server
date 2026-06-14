import { Resolver, Mutation, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrescriptionsService } from './prescriptions.service';
import { PrescriptionType } from './entities/prescription.entity';
import { IssuePrescriptionInput, UpdatePrescriptionInput, MedicationInput } from './dto/prescription.input';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class PrescriptionsResolver {
  constructor(private prescriptionsService: PrescriptionsService) {}

  @Mutation(() => PrescriptionType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async issuePrescription(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
    @Args('medications', { type: () => [MedicationInput] }) medications: MedicationInput[],
    @Args('notes', { type: () => String, nullable: true }) notes?: string,
    @Args('testResults', { type: () => String, nullable: true }) testResults?: string,
    @Args('identifiedProblem', { type: () => String, nullable: true }) identifiedProblem?: string,
    @Args('diagnosis', { type: () => String, nullable: true }) diagnosis?: string,
    @Args('followUpDate', { type: () => String, nullable: true }) followUpDate?: string,
    @Args('referral', { type: () => String, nullable: true }) referral?: string,
    @Args('followUpInstructions', { type: () => String, nullable: true }) followUpInstructions?: string,
    @Args('expiresAt', { type: () => String, nullable: true }) expiresAt?: string,
  ): Promise<PrescriptionType> {
    const input: IssuePrescriptionInput = { appointmentId, medications, notes, testResults, identifiedProblem, diagnosis, followUpDate, referral, followUpInstructions, expiresAt };
    return this.prescriptionsService.issuePrescription(user.id, input);
  }

  @Query(() => [PrescriptionType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async myPrescriptions(
    @CurrentUser() user: any,
    @Args('activeOnly', { type: () => Boolean, nullable: true }) activeOnly?: boolean,
  ): Promise<PrescriptionType[]> {
    return this.prescriptionsService.myPrescriptions(user.id, activeOnly);
  }

  @Query(() => [PrescriptionType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async patientPrescriptions(
    @Args('patientId', { type: () => ID }) patientId: string,
    @Args('activeOnly', { type: () => Boolean, nullable: true }) activeOnly?: boolean,
  ): Promise<PrescriptionType[]> {
    return this.prescriptionsService.myPrescriptions(patientId, activeOnly);
  }

  @Mutation(() => PrescriptionType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async updatePrescription(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
    @Args('medications', { type: () => [MedicationInput] }) medications: MedicationInput[],
    @Args('notes', { type: () => String, nullable: true }) notes?: string,
    @Args('testResults', { type: () => String, nullable: true }) testResults?: string,
    @Args('identifiedProblem', { type: () => String, nullable: true }) identifiedProblem?: string,
    @Args('diagnosis', { type: () => String, nullable: true }) diagnosis?: string,
    @Args('followUpDate', { type: () => String, nullable: true }) followUpDate?: string,
    @Args('referral', { type: () => String, nullable: true }) referral?: string,
    @Args('followUpInstructions', { type: () => String, nullable: true }) followUpInstructions?: string,
    @Args('expiresAt', { type: () => String, nullable: true }) expiresAt?: string,
  ): Promise<PrescriptionType> {
    const input: UpdatePrescriptionInput = { id, medications, notes, testResults, identifiedProblem, diagnosis, followUpDate, referral, followUpInstructions, expiresAt };
    return this.prescriptionsService.updatePrescription(user.id, input);
  }

  @Query(() => [PrescriptionType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async doctorIssuedPrescriptions(
    @CurrentUser() user: any,
    @Args('activeOnly', { type: () => Boolean, nullable: true }) activeOnly?: boolean,
  ): Promise<PrescriptionType[]> {
    return this.prescriptionsService.doctorIssuedPrescriptions(user.id, activeOnly);
  }

  @Query(() => [PrescriptionType])
  @UseGuards(GqlAuthGuard)
  async appointmentPrescriptions(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<PrescriptionType[]> {
    return this.prescriptionsService.appointmentPrescriptions(appointmentId, user.id);
  }

  @Query(() => [PrescriptionType])
  @UseGuards(GqlAuthGuard)
  async doctorPatientPrescriptions(
    @Args('doctorId', { type: () => ID }) doctorId: string,
    @Args('patientId', { type: () => ID }) patientId: string,
  ): Promise<PrescriptionType[]> {
    return this.prescriptionsService.doctorPatientPrescriptions(doctorId, patientId);
  }

  @Mutation(() => String)
  @UseGuards(GqlAuthGuard)
  async downloadPrescription(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<string> {
    return this.prescriptionsService.downloadPrescription(id, user.id);
  }
}
