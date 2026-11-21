import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

const TRACE = process.env.NODE_ENV === 'test';

@Injectable()
export class PrismaService extends PrismaClient<Prisma.PrismaClientOptions, 'query'> implements OnModuleInit, OnModuleDestroy {
  private readonly queryListeners = new Set<() => void>();

  constructor() {
    super(TRACE ? { log: [{ emit: 'event', level: 'query' }] } : {});
    if (TRACE) this.$on('query', () => this.queryListeners.forEach((f) => f()));
  }

  /** Chỉ dùng trong test (NODE_ENV=test): đếm truy vấn SQL. Trả hàm hủy đăng ký. */
  onQuery(listener: () => void): () => void {
    this.queryListeners.add(listener);
    return () => this.queryListeners.delete(listener);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
