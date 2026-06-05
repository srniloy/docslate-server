import { Module } from '@nestjs/common';
import { IntakeResolver } from './intake.resolver';
import { IntakeService } from './intake.service';
import { AiService } from './ai.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  providers: [IntakeResolver, IntakeService, AiService],
})
export class IntakeModule {}
