import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDoctorProfileInput } from './dto/create-doctor-profile.input';
import { CreateAvailabilityInput, DoctorSearchFiltersInput } from './dto/availability.input';
import { DoctorProfileType, DoctorWithUserType } from './entities/doctor.entity';
import { AvailabilityType } from './entities/availability.entity';
import { ReviewType } from './entities/review.entity';
import { AppointmentStatus, DayOfWeek, RatingValue } from '@prisma/client';

@Injectable()
export class DoctorsService {
  constructor(private prisma: PrismaService) {}

  async createDoctorProfile(
    userId: string,
    input: CreateDoctorProfileInput,
  ): Promise<DoctorProfileType> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.prisma.doctorProfile.findUnique({
      where: { userId },
    });
    if (existing) throw new BadRequestException('Doctor profile already exists');

    const doctorProfile = await this.prisma.doctorProfile.create({
      data: {
        userId,
        specialty: input.specialty,
        qualifications: input.qualifications,
        consultationFee: input.consultationFee,
        bio: input.bio,
        location: input.location,
        licenseNumber: input.licenseNumber,
        yearsExperience: input.yearsExperience,
      },
    });

    return doctorProfile as DoctorProfileType;
  }

  async updateDoctorProfile(
    userId: string,
    input: CreateDoctorProfileInput,
  ): Promise<DoctorProfileType> {
    const doctorProfile = await this.prisma.doctorProfile.findUnique({
      where: { userId },
    });
    if (!doctorProfile) throw new NotFoundException('Doctor profile not found');

    const updated = await this.prisma.doctorProfile.update({
      where: { userId },
      data: {
        specialty: input.specialty,
        qualifications: input.qualifications,
        consultationFee: input.consultationFee,
        bio: input.bio,
        location: input.location,
        licenseNumber: input.licenseNumber,
        yearsExperience: input.yearsExperience,
      },
    });
    return updated as DoctorProfileType;
  }

  async getDoctorProfile(userId: string): Promise<DoctorProfileType> {
    const doctorProfile = await this.prisma.doctorProfile.findUnique({
      where: { userId },
      include: {
        user: true,
      },
    });
    if (!doctorProfile) throw new NotFoundException('Doctor profile not found');
    return doctorProfile as DoctorProfileType;
  }

  async getDoctorWithUser(userId: string): Promise<DoctorWithUserType> {
    const doctorProfile = await this.prisma.doctorProfile.findUnique({
      where: { userId },
      include: { user: true },
    });
    if (!doctorProfile) throw new NotFoundException('Doctor profile not found');

    return {
      ...doctorProfile,
      name: doctorProfile.user.name,
      email: doctorProfile.user.email,
      isActive: doctorProfile.user.isActive,
      isVerified: doctorProfile.user.isVerified,
    } as DoctorWithUserType;
  }

  async searchDoctors(
    filters: DoctorSearchFiltersInput,
  ): Promise<DoctorWithUserType[]> {
    const doctors = await this.prisma.doctorProfile.findMany({
      where: {
        isVerified: true,
        ...(filters.specialty && {
          specialty: { contains: filters.specialty, mode: 'insensitive' },
        }),
        ...(filters.location && {
          location: { contains: filters.location, mode: 'insensitive' },
        }),
        ...(filters.maxFee != null && {
          consultationFee: { lte: filters.maxFee },
        }),
        ...(filters.minRating != null && filters.minRating > 0 && {
          averageRating: { gte: filters.minRating },
        }),
        user: {
          isActive: true,
          ...(filters.name && {
            name: { contains: filters.name, mode: 'insensitive' },
          }),
          ...(filters.availableOnDay && {
            availabilities: {
              some: {
                dayOfWeek: filters.availableOnDay as DayOfWeek,
                isActive: true,
              },
            },
          }),
        },
      },
      include: { user: true },
    });

    return doctors.map((doc) => ({
      ...doc,
      name: doc.user.name,
      email: doc.user.email,
      isActive: doc.user.isActive,
      isVerified: doc.user.isVerified,
    })) as DoctorWithUserType[];
  }

  async addAvailability(
    doctorId: string,
    input: CreateAvailabilityInput,
  ): Promise<AvailabilityType> {
    const doctorExists = await this.prisma.user.findUnique({
      where: { id: doctorId },
    });
    if (!doctorExists) throw new NotFoundException('Doctor not found');

    return this.prisma.availability.create({
      data: {
        doctorId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        slotDuration: input.slotDuration || 30,
      },
    });
  }

  async updateAvailability(
    availabilityId: string,
    input: CreateAvailabilityInput,
  ): Promise<AvailabilityType> {
    const availability = await this.prisma.availability.findUnique({
      where: { id: availabilityId },
    });
    if (!availability) throw new NotFoundException('Availability not found');

    return this.prisma.availability.update({
      where: { id: availabilityId },
      data: {
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
        slotDuration: input.slotDuration || 30,
      },
    });
  }

  async deleteAvailability(availabilityId: string): Promise<boolean> {
    await this.prisma.availability.delete({
      where: { id: availabilityId },
    });
    return true;
  }

  async getDoctorAvailabilities(doctorId: string): Promise<AvailabilityType[]> {
    return this.prisma.availability.findMany({
      where: {
        doctorId,
        isActive: true,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async addReview(
    doctorId: string,
    patientId: string,
    rating: RatingValue,
    comment?: string,
  ): Promise<ReviewType> {
    const doctor = await this.prisma.doctorProfile.findUnique({
      where: { userId: doctorId },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');

    const existingReview = await this.prisma.review.findUnique({
      where: { doctorId_patientId: { doctorId, patientId } },
    });

    let review;
    if (existingReview) {
      review = await this.prisma.review.update({
        where: { doctorId_patientId: { doctorId, patientId } },
        data: { rating, comment },
      });
    } else {
      review = await this.prisma.review.create({
        data: {
          doctorId,
          patientId,
          rating,
          comment,
        },
      });
    }

    await this.updateDoctorRating(doctorId);
    return review;
  }

  async updateDoctorRating(doctorId: string): Promise<void> {
    const reviews = await this.prisma.review.findMany({
      where: { doctorId },
    });

    if (reviews.length === 0) {
      await this.prisma.doctorProfile.update({
        where: { userId: doctorId },
        data: { averageRating: 0, totalReviews: 0 },
      });
      return;
    }

    const ratingMap = {
      ONE: 1,
      TWO: 2,
      THREE: 3,
      FOUR: 4,
      FIVE: 5,
    };

    const sum = reviews.reduce(
      (acc, review) => acc + ratingMap[review.rating],
      0,
    );
    const average = sum / reviews.length;

    await this.prisma.doctorProfile.update({
      where: { userId: doctorId },
      data: {
        averageRating: Math.round(average * 100) / 100,
        totalReviews: reviews.length,
      },
    });
  }

  async getDoctorReviews(doctorId: string): Promise<ReviewType[]> {
    const reviews = await this.prisma.review.findMany({
      where: { doctorId },
      include: { patient: true },
      orderBy: { createdAt: 'desc' },
    });

    return reviews.map((review) => ({
      ...review,
      patientName: review.patient.name,
    })) as ReviewType[];
  }

  async hasCompletedAppointmentWithDoctor(
    patientId: string,
    doctorId: string,
  ): Promise<boolean> {
    const appt = await this.prisma.appointment.findFirst({
      where: { patientId, doctorId, status: AppointmentStatus.COMPLETED },
      select: { id: true },
    });
    return !!appt;
  }

  async submitDoctorApplication(userId: string, input: CreateDoctorProfileInput): Promise<DoctorProfileType> {
    const profile = await this.prisma.doctorProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Doctor profile not found');
    if (profile.applicationStatus !== 'NOT_SUBMITTED' && profile.applicationStatus !== 'REJECTED') {
      throw new BadRequestException('Application already submitted');
    }

    const updated = await this.prisma.doctorProfile.update({
      where: { userId },
      data: {
        specialty: input.specialty,
        qualifications: input.qualifications,
        consultationFee: input.consultationFee,
        bio: input.bio,
        location: input.location,
        licenseNumber: input.licenseNumber,
        yearsExperience: input.yearsExperience,
        applicationStatus: 'PENDING',
      },
    });
    return updated as DoctorProfileType;
  }

  async verifyDoctor(doctorId: string): Promise<DoctorProfileType> {
    const verified = await this.prisma.doctorProfile.update({
      where: { userId: doctorId },
      data: { isVerified: true, verifiedAt: new Date() },
    });
    return verified as DoctorProfileType;
  }

  async rejectDoctorApplication(doctorId: string, reason: string): Promise<boolean> {
    const profile = await this.prisma.doctorProfile.findUnique({ where: { userId: doctorId } });
    if (!profile) throw new NotFoundException('Doctor profile not found');

    // Ensure profile stays unverified; log rejection reason via notification
    await this.prisma.notification.create({
      data: {
        userId: doctorId,
        type: 'APPLICATION_REJECTED',
        title: 'Doctor Application Rejected',
        body: reason,
      },
    });
    return true;
  }
}
