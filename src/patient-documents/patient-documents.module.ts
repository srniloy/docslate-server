import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PatientDocumentsService } from './patient-documents.service';
import { PatientDocumentsResolver } from './patient-documents.resolver';
import { PatientDocumentsController } from './patient-documents.controller';

@Module({
  imports: [PrismaModule],
  providers: [PatientDocumentsService, PatientDocumentsResolver],
  controllers: [PatientDocumentsController],
})
export class PatientDocumentsModule {}
