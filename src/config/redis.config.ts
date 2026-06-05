import { registerAs } from '@nestjs/config';
import Redis from 'ioredis';

export const redisConfig = registerAs('redis', () => ({
  url: process.env.REDIS_URL ?? 'redis://localhost:6379',
}));

export function createRedisClient(): Redis {
  return new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
}
