import { Resolver, Query, Mutation, Args, ID, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import {
  AdminUsersResponse,
  AdminUserType,
  DoctorApplicationsResponse,
  ReviewResultType,
  AdminAnalyticsType,
} from './dto/admin-response.type';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Resolver()
export class AdminResolver {
  constructor(private adminService: AdminService) {}

  @Query(() => AdminUsersResponse)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async adminUsers(
    @Args('search', { nullable: true }) search?: string,
    @Args('role', { nullable: true }) role?: string,
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page?: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 10 }) limit?: number,
  ): Promise<AdminUsersResponse> {
    return this.adminService.getUsers(search, role, page, limit);
  }

  @Mutation(() => AdminUserType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateUserRole(
    @Args('userId', { type: () => ID }) userId: string,
    @Args('role') role: string,
  ): Promise<AdminUserType> {
    return this.adminService.updateUserRole(userId, role);
  }

  @Mutation(() => AdminUserType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async toggleUserStatus(
    @Args('userId', { type: () => ID }) userId: string,
  ): Promise<AdminUserType> {
    return this.adminService.toggleUserStatus(userId);
  }

  @Query(() => DoctorApplicationsResponse)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async doctorApplications(
    @Args('status', { nullable: true }) status?: string,
    @Args('page', { type: () => Int, nullable: true, defaultValue: 1 }) page?: number,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 10 }) limit?: number,
  ): Promise<DoctorApplicationsResponse> {
    return this.adminService.getDoctorApplications(status, page, limit);
  }

  @Mutation(() => ReviewResultType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async reviewDoctorApplication(
    @Args('applicationId', { type: () => ID }) applicationId: string,
    @Args('action') action: string,
    @Args('rejectionReason', { nullable: true }) rejectionReason?: string,
  ): Promise<ReviewResultType> {
    return this.adminService.reviewDoctorApplication(applicationId, action, rejectionReason);
  }

  @Query(() => AdminAnalyticsType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async adminAnalytics(): Promise<AdminAnalyticsType> {
    return this.adminService.getAnalytics();
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async broadcastNotification(
    @Args('title') title: string,
    @Args('message') message: string,
    @Args('priority', { nullable: true }) priority?: string,
  ): Promise<boolean> {
    return this.adminService.broadcastNotification(title, message, priority);
  }
}
