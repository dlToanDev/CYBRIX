import { PrismaClient } from '@prisma/client';

/** Prisma client trỏ vào schema test của lần chạy hiện tại (DATABASE_URL do helpers/env đặt). */
export function testPrisma(): PrismaClient {
  return new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
}
