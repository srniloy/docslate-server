import { UseGuards } from '@nestjs/common';
import { Args, Field, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@prisma/client';
import { AuthService } from './auth.service';
import { AuthResponse } from './dto/auth-response.type';
import { ChangePasswordInput } from './dto/change-password.input';
import { LoginInput } from './dto/login.input';
import { RegisterInput } from './dto/register.input';
import { UpdateProfileInput } from './dto/update-profile.input';
import { CurrentUser } from './decorators/current-user.decorator';
import { GqlAuthGuard } from './guards/gql-auth.guard';
import { GqlThrottlerGuard } from './guards/gql-throttler.guard';
import { UserType } from '../users/entities/user.entity';

@ObjectType()
class TokenResponse {
  @Field()
  accessToken: string;

  @Field()
  refreshToken: string;
}

@Resolver()
export class AuthResolver {
  constructor(private auth: AuthService) {}

  @Mutation(() => UserType)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async register(@Args('input') input: RegisterInput): Promise<UserType> {
    return this.auth.register(input) as unknown as UserType;
  }

  @Mutation(() => AuthResponse)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(@Args('input') input: LoginInput): Promise<AuthResponse> {
    return this.auth.login(input) as unknown as AuthResponse;
  }

  @Mutation(() => Boolean)
  async verifyEmail(@Args('token') token: string): Promise<boolean> {
    return this.auth.verifyEmail(token);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  async forgotPassword(@Args('email') email: string): Promise<boolean> {
    return this.auth.forgotPassword(email);
  }

  @Mutation(() => Boolean)
  async resetPassword(
    @Args('token') token: string,
    @Args('newPassword') newPassword: string,
  ): Promise<boolean> {
    return this.auth.resetPassword(token, newPassword);
  }

  @Mutation(() => TokenResponse)
  async refreshToken(@Args('refreshToken') refreshToken: string): Promise<TokenResponse> {
    return this.auth.refreshToken(refreshToken);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard)
  async logout(@CurrentUser() user: User): Promise<boolean> {
    return this.auth.logout(user.id);
  }

  @Mutation(() => UserType)
  @UseGuards(GqlAuthGuard)
  async updateProfile(
    @CurrentUser() user: User,
    @Args('input') input: UpdateProfileInput,
  ): Promise<UserType> {
    return this.auth.updateProfile(user.id, input) as unknown as UserType;
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard)
  async changePassword(
    @CurrentUser() user: User,
    @Args('input') input: ChangePasswordInput,
  ): Promise<boolean> {
    return this.auth.changePassword(user.id, input);
  }

  @Mutation(() => Boolean)
  @UseGuards(GqlAuthGuard)
  async deleteAccount(@CurrentUser() user: User): Promise<boolean> {
    return this.auth.deleteAccount(user.id);
  }

  @Query(() => UserType)
  @UseGuards(GqlAuthGuard)
  me(@CurrentUser() user: User): UserType {
    return user as unknown as UserType;
  }
}
