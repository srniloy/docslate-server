import {
  Controller, Post, Delete, UseGuards, UseInterceptors,
  UploadedFile, ParseFilePipe, MaxFileSizeValidator,
  FileTypeValidator, Param, Body, Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { v4 as uuid } from 'uuid';
import { PatientDocumentsService } from './patient-documents.service';

const UPLOAD_DIR = join(process.cwd(), 'uploads', 'documents');

@Controller('documents')
@UseGuards(AuthGuard('jwt'))
export class PatientDocumentsController {
  constructor(private service: PatientDocumentsService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: UPLOAD_DIR,
        filename: (_req: any, file: any, cb: any) => {
          const ext = extname(file.originalname);
          cb(null, `${uuid()}${ext}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType: /^(application\/pdf|image\/(jpeg|png|gif|webp|bmp)|application\/msword|application\/vnd\.(ms-excel|ms-powerpoint|openxmlformats)|text\/(plain|csv))/,
            skipMagicNumbersValidation: true,
          }),
        ],
      }),
    )
    file: any,
    @Body('documentDate') documentDate: string,
    @Body('appointmentId') appointmentId: string | undefined,
    @Body('description') description: string | undefined,
    @Req() req: any,
  ) {
    return this.service.upload(
      req.user.id,
      file,
      documentDate,
      appointmentId,
      description,
    );
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @Req() req: any) {
    await this.service.delete(id, req.user.id);
    return { success: true };
  }
}
