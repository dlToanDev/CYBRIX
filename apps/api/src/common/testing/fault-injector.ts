import { Global, Injectable, Module } from '@nestjs/common';

/**
 * Điểm gây lỗi có chủ đích để kiểm chứng rollback (TC-14).
 * `at()` là no-op trừ khi test đã `arm()` điểm đó; `arm()` chỉ cho phép khi NODE_ENV=test.
 */
@Injectable()
export class FaultInjector {
  private readonly armed = new Set<string>();

  arm(point: string): void {
    if (process.env.NODE_ENV !== 'test') throw new Error('FaultInjector chỉ dùng trong test');
    this.armed.add(point);
  }

  at(point: string): void {
    if (this.armed.delete(point)) throw new Error(`Injected fault at ${point}`);
  }
}

@Global()
@Module({ providers: [FaultInjector], exports: [FaultInjector] })
export class FaultInjectorModule {}
