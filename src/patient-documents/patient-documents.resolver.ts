import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { PatientDocumentsService } from './patient-documents.service';
import { PatientDocumentType } from './entities/patient-document.entity';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class PatientDocumentsResolver {
  constructor(private service: PatientDocumentsService) {}

  @Query(() => [PatientDocumentType])
  @UseGuards(GqlAuthGuard)
  async myDocuments(
    @CurrentUser() user: any,
  ): Promise<PatientDocumentType[]> {
    return this.service.findByPatient(user.id, user.id);
  }

  @Query(() => [PatientDocumentType])
  @UseGuards(GqlAuthGuard)
  async appointmentDocuments(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<PatientDocumentType[]> {
    return this.service.findByAppointment(appointmentId, user.id);
  }

  @Query(() => [PatientDocumentType])
  @UseGuards(GqlAuthGuard)
  async patientDocumentsByAppointment(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<PatientDocumentType[]> {
    return this.service.findByAppointmentPatient(appointmentId, user.id);
  }
}
