import { Resolver, Mutation, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { IntakeService } from './intake.service';
import { SubmitIntakeFormInput } from './dto/submit-intake.input';
import { IntakeFormResultType, IntakeFormType } from './entities/intake-form.entity';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class IntakeResolver {
  constructor(private intakeService: IntakeService) {}

  /**
   * Submits an intake form for AI analysis (FR-03.1 – FR-03.4).
   * - No appointmentId: analyses only, no DB write (standalone flow).
   * - With appointmentId: analyses + persists to IntakeForm table (booking flow).
   * Only patients may call this mutation.
   */
  @Mutation(() => IntakeFormResultType)
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async submitIntakeForm(
    @CurrentUser() user: any,
    @Args('input') input: SubmitIntakeFormInput,
  ): Promise<IntakeFormResultType> {
    return this.intakeService.submitIntakeForm(user.id, input);
  }

  /**
   * Returns the stored intake form for a given appointment.
   * Accessible by the patient who owns it, the assigned doctor, or an admin (FR-03.6).
   */
  @Query(() => IntakeFormType)
  @UseGuards(GqlAuthGuard)
  async getIntakeForm(
    @CurrentUser() user: any,
    @Args('appointmentId', { type: () => ID }) appointmentId: string,
  ): Promise<IntakeFormType> {
    return this.intakeService.getIntakeForm(appointmentId, user.id, user.role as Role);
  }

  /**
   * Returns all intake forms submitted by the authenticated patient.
   */
  @Query(() => [IntakeFormType])
  @UseGuards(GqlAuthGuard, RolesGuard)
  @Roles(Role.PATIENT)
  async myIntakeForms(@CurrentUser() user: any): Promise<IntakeFormType[]> {
    return this.intakeService.getIntakeFormsByPatient(user.id);
  }
}
