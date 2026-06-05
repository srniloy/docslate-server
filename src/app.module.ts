import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ThrottlerModule } from '@nestjs/throttler';
import { join } from 'path';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuthModule } from './auth/auth.module';
import { DoctorsModule } from './doctors/doctors.module';
import { IntakeModule } from './intake/intake.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { MessagesModule } from './messages/messages.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      playground: process.env.NODE_ENV !== 'production',
      introspection: process.env.NODE_ENV !== 'production',
      subscriptions: {
        'graphql-ws': {
          path: '/graphql',
        },
      },
      context: (ctx: any) => {
        // HTTP queries/mutations: ctx = { req, res }
        if (ctx.req) return { req: ctx.req, res: ctx.res };
        // Subscriptions (graphql-ws): ctx = { connectionParams, ... }
        return ctx;
      },
    }),
    PrismaModule,
    RedisModule,
    HealthModule,
    UsersModule,
    NotificationsModule,
    AuthModule,
    DoctorsModule,
    IntakeModule,
    AppointmentsModule,
    MessagesModule,
  ],
})
export class AppModule {}
