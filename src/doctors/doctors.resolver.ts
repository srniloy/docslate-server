import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { DoctorsService } from './doctors.service';
import { DoctorProfileType, DoctorWithUserType } from './entities/doctor.entity';
import { AvailabilityType } from './entities/availability.entity';
import { ReviewType } from './entities/review.entity';
import { CreateDoctorProfileInput } from './dto/create-doctor-profile.input';
import { CreateAvailabilityInput, DoctorSearchFiltersInput } from './dto/availability.input';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { RatingValue } from '@prisma/client';

@Resolver()
export class DoctorsResolver {
  constructor(private doctorsService: DoctorsService) {}

  @Mutation(() => DoctorProfileType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async createDoctorProfile(
    @CurrentUser() user: any,
    @Args('input') input: CreateDoctorProfileInput,
  ): Promise<DoctorProfileType> {
    return this.doctorsService.createDoctorProfile(user.id, input);
  }

  @Mutation(() => DoctorProfileType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async updateDoctorProfile(
    @CurrentUser() user: any,
    @Args('input') input: CreateDoctorProfileInput,
  ): Promise<DoctorProfileType> {
    return this.doctorsService.updateDoctorProfile(user.id, input);
  }

  @Query(() => DoctorProfileType)
  @UseGuards(GqlAuthGuard)
  async getDoctorProfile(
    @Args('userId', { type: () => ID }) userId: string,
  ): Promise<DoctorProfileType> {
    return this.doctorsService.getDoctorProfile(userId);
  }

  @Query(() => DoctorWithUserType)
  async getDoctor(
    @Args('userId', { type: () => ID }) userId: string,
  ): Promise<DoctorWithUserType> {
    return this.doctorsService.getDoctorWithUser(userId);
  }

  @Query(() => [DoctorWithUserType])
  async searchDoctors(
    @Args('filters', { nullable: true, type: () => DoctorSearchFiltersInput })
    filters?: DoctorSearchFiltersInput,
  ): Promise<DoctorWithUserType[]> {
    return this.doctorsService.searchDoctors(filters ?? {});
  }

  @Mutation(() => AvailabilityType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async addAvailability(
    @CurrentUser() user: any,
    @Args('input') input: CreateAvailabilityInput,
  ): Promise<AvailabilityType> {
    return this.doctorsService.addAvailability(user.id, input);
  }

  @Mutation(() => AvailabilityType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async updateAvailability(
    @Args('availabilityId', { type: () => ID })
    availabilityId: string,
    @Args('input') input: CreateAvailabilityInput,
  ): Promise<AvailabilityType> {
    return this.doctorsService.updateAvailability(availabilityId, input);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async deleteAvailability(
    @Args('availabilityId', { type: () => ID })
    availabilityId: string,
  ): Promise<boolean> {
    return this.doctorsService.deleteAvailability(availabilityId);
  }

  @Query(() => [AvailabilityType])
  async getDoctorAvailabilities(
    @Args('doctorId', { type: () => ID }) doctorId: string,
  ): Promise<AvailabilityType[]> {
    return this.doctorsService.getDoctorAvailabilities(doctorId);
  }

  @Mutation(() => ReviewType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async addReview(
    @CurrentUser() user: any,
    @Args('doctorId', { type: () => ID }) doctorId: string,
    @Args('rating', { type: () => RatingValue }) rating: RatingValue,
    @Args('comment', { nullable: true }) comment?: string,
  ): Promise<ReviewType> {
    return this.doctorsService.addReview(doctorId, user.id, rating, comment);
  }

  @Query(() => [ReviewType])
  async getDoctorReviews(
    @Args('doctorId', { type: () => ID }) doctorId: string,
  ): Promise<ReviewType[]> {
    return this.doctorsService.getDoctorReviews(doctorId);
  }

  @Query(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async hasCompletedAppointmentWithDoctor(
    @CurrentUser() user: any,
    @Args('doctorId', { type: () => ID }) doctorId: string,
  ): Promise<boolean> {
    return this.doctorsService.hasCompletedAppointmentWithDoctor(user.id, doctorId);
  }

  @Mutation(() => DoctorProfileType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.DOCTOR)
  async submitDoctorApplication(
    @CurrentUser() user: any,
    @Args('input') input: CreateDoctorProfileInput,
  ): Promise<DoctorProfileType> {
    return this.doctorsService.submitDoctorApplication(user.id, input);
  }

  @Mutation(() => DoctorProfileType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async verifyDoctor(
    @Args('doctorId', { type: () => ID }) doctorId: string,
  ): Promise<DoctorProfileType> {
    return this.doctorsService.verifyDoctor(doctorId);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async rejectDoctorApplication(
    @Args('doctorId', { type: () => ID }) doctorId: string,
    @Args('reason') reason: string,
  ): Promise<boolean> {
    return this.doctorsService.rejectDoctorApplication(doctorId, reason);
  }
}
