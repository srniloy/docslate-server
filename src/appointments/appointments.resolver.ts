import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AppointmentsService } from './appointments.service';
import { AppointmentType } from './entities/appointment.entity';
import { DoctorStatsType, DoctorEarningsType } from './entities/doctor-stats.entity';
import { BookAppointmentInput } from './dto/book-appointment.input';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class AppointmentsResolver {
  constructor(private appointmentsService: AppointmentsService) {}

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async bookAppointment(
    @CurrentUser() user: any,
    @Args('input') input: BookAppointmentInput,
  ): Promise<AppointmentType> {
    return this.appointmentsService.bookAppointment(user.id, input);
  }

  @Query(() => [String])
  async getBookedSlots(
    @Args('doctorId', { type: () => ID }) doctorId: string,
    @Args('startDate') startDate: string,
    @Args('endDate') endDate: string,
  ): Promise<string[]> {
    return this.appointmentsService.getBookedSlots(doctorId, startDate, endDate);
  }

  @Query(() => [AppointmentType])
  @UseGuards(GqlAuthGuard)
  async myAppointments(@CurrentUser() user: any): Promise<AppointmentType[]> {
    return this.appointmentsService.myAppointments(user.id, user.role as Role);
  }

  @Query(() => [AppointmentType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async patientAppointmentHistory(
    @CurrentUser() user: any,
    @Args('patientId', { type: () => ID }) patientId: string,
  ): Promise<AppointmentType[]> {
    return this.appointmentsService.patientAppointmentHistory(user.id, patientId);
  }

  @Query(() => AppointmentType)
  @UseGuards(GqlAuthGuard)
  async appointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.getAppointment(id, user.id, user.role as Role);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard)
  async cancelAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.cancelAppointment(id, user.id, user.role as Role);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async acceptAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.acceptAppointment(id, user.id);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async startAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.startAppointment(id, user.id);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async completeAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.completeAppointment(id, user.id);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async declineAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
    @Args('reason', { nullable: true }) reason?: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.declineAppointment(id, user.id, reason);
  }

  @Query(() => DoctorStatsType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async doctorStats(@CurrentUser() user: any): Promise<DoctorStatsType> {
    return this.appointmentsService.doctorStats(user.id);
  }

  @Query(() => DoctorEarningsType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async doctorEarnings(@CurrentUser() user: any): Promise<DoctorEarningsType> {
    return this.appointmentsService.doctorEarnings(user.id);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async updateConsultationNotes(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
    @Args('notes') notes: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.updateConsultationNotes(id, user.id, notes);
  }

  @Mutation(() => AppointmentType)
  @UseGuards(GqlAuthGuard)
  async rescheduleAppointment(
    @CurrentUser() user: any,
    @Args('id', { type: () => ID }) id: string,
    @Args('availabilityId', { type: () => ID }) availabilityId: string,
    @Args('scheduledDate') scheduledDate: string,
  ): Promise<AppointmentType> {
    return this.appointmentsService.rescheduleAppointment(
      id,
      availabilityId,
      scheduledDate,
      user.id,
      user.role as Role,
    );
  }
}
