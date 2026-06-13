import { Field, ID, ObjectType, Int } from '@nestjs/graphql';

@ObjectType()
export class PatientDocumentType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  patientId: string;

  @Field(() => ID, { nullable: true })
  appointmentId?: string;

  @Field()
  fileName: string;

  @Field()
  originalName: string;

  @Field()
  mimeType: string;

  @Field(() => Int)
  fileSize: number;

  @Field()
  documentDate: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  createdAt: Date;

  @Field()
  fileUrl: string;
}
