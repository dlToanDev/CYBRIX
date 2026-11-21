import { Global, Injectable, Module } from '@nestjs/common';

/** Nguồn thời gian duy nhất cho nghiệp vụ tính tiền (test có thể đóng băng). */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}

@Global()
@Module({ providers: [Clock], exports: [Clock] })
export class ClockModule {}
