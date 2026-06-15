import { Field, ObjectType } from '@nestjs/graphql';
import { UserType } from '../../users/entities/user.entity';

@ObjectType()
export class AuthResponse {
  @Field()
  accessToken: string;

  @Field()
  refreshToken: string;

  @Field(() => UserType)
  user: UserType;

  @Field({ nullable: true })
  doctorApplicationStatus?: string;
}
