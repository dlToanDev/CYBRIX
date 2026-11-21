import { Injectable } from '@nestjs/common';
import { hash, verify } from 'argon2';
import { ARGON2_OPTIONS } from '../../common/crypto';

@Injectable()
export class PasswordService {
  /** Hash giả để verify khi user không tồn tại → thời gian phản hồi tương đương (chống dò user). */
  private dummyHash = hash('dummy-password-for-timing', ARGON2_OPTIONS);

  hash(password: string): Promise<string> {
    return hash(password, ARGON2_OPTIONS);
  }

  async verify(passwordHash: string | null, password: string): Promise<boolean> {
    const target = passwordHash ?? (await this.dummyHash);
    const ok = await verify(target, password).catch(() => false);
    return passwordHash !== null && ok;
  }

  /** Chính sách: 10–128 ký tự, không chứa username. Trả lỗi theo field hoặc null. */
  policyViolation(password: string, username: string): string | null {
    if (password.length < 10 || password.length > 128) return 'length';
    if (password.toLowerCase().includes(username.toLowerCase())) return 'contains_username';
    return null;
  }
}
