import { Inject, Injectable } from '@nestjs/common';
import { Errors } from '../../common/errors';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { EventsService } from '../events/events.service';
import { PasswordService } from './password.service';
import { SessionStore } from './session.store';

export const BAD_CREDENTIALS = 'Tên đăng nhập hoặc mật khẩu không đúng';

export interface CurrentUserDto {
  id: string;
  username: string;
  role: string;
  permissions: string[];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionStore,
    private readonly events: EventsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async login(usernameRaw: string, password: string, ip?: string, userAgent?: string) {
    const username = usernameRaw.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    const valid = await this.passwords.verify(user?.passwordHash ?? null, password);
    const locked =
      !!user && (user.status === 'LOCKED' || (user.lockedUntil !== null && user.lockedUntil > new Date()));

    if (!user || locked || !valid) {
      const reason = !user ? 'UNKNOWN_USER' : locked ? 'LOCKED' : 'BAD_CREDENTIALS';
      if (user && !locked) await this.registerFailure(user.id);
      await this.events.record({
        eventType: 'AUTH_LOGIN_FAILED',
        actorId: user?.id ?? null,
        actorType: user ? 'USER' : 'SYSTEM',
        entityType: 'user',
        entityId: user?.id ?? null,
        metadata: { username, reason },
      });
      throw Errors.unauthenticated(BAD_CREDENTIALS);
    }

    // Serialize token issuance with password resets, account locks and role changes.
    const { token, csrfToken } = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      const current = await tx.user.findUniqueOrThrow({ where: { id: user.id } });
      if (
        current.passwordHash !== user.passwordHash ||
        current.roleId !== user.roleId ||
        current.status !== 'ACTIVE' ||
        (current.lockedUntil && current.lockedUntil > new Date())
      )
        throw Errors.unauthenticated(BAD_CREDENTIALS);
      await tx.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
      const created = await this.sessions.create(user.id, ip, userAgent, tx);
      await this.events.record(
        {
          eventType: 'AUTH_LOGIN_SUCCESS',
          actorId: user.id,
          entityType: 'user',
          entityId: user.id,
          metadata: { username },
        },
        tx,
      );
      return created;
    });
    const dto: CurrentUserDto = {
      id: user.id,
      username: user.username,
      role: user.role.code,
      permissions: user.role.permissions.map((rp) => rp.permission.code).sort(),
    };
    return { user: dto, token, csrfToken };
  }

  /** Tăng bộ đếm sai bằng một câu SQL atomic (không đọc-rồi-ghi) → request song song đều được tính. */
  private async registerFailure(userId: string): Promise<void> {
    const [row] = await this.prisma.$queryRaw<{ failed_login_count: number }[]>`
      UPDATE users SET failed_login_count = failed_login_count + 1 WHERE id = ${userId}::uuid RETURNING failed_login_count`;
    if (row && row.failed_login_count >= this.env.LOGIN_MAX_FAILED_ATTEMPTS) {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          failedLoginCount: 0,
          lockedUntil: new Date(Date.now() + this.env.LOGIN_LOCK_MINUTES * 60_000),
        },
      });
    }
  }

  async logout(sessionId: string, userId: string): Promise<void> {
    await this.sessions.revoke(sessionId);
    await this.events.record({
      eventType: 'AUTH_LOGOUT',
      actorId: userId,
      entityType: 'user',
      entityId: userId,
    });
  }

  async changePassword(
    userId: string,
    sessionId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await this.passwords.verify(user.passwordHash, currentPassword))) {
      throw Errors.unauthenticated('Mật khẩu hiện tại không đúng');
    }
    const violation = this.passwords.policyViolation(newPassword, user.username);
    if (violation) {
      throw Errors.unprocessable('VALIDATION_FAILED', 'Mật khẩu mới không đạt chính sách', [
        { field: 'newPassword', constraints: [violation] },
      ]);
    }
    const passwordHash = await this.passwords.hash(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: new Date() } });
      await this.sessions.revokeAllForUser(userId, sessionId, tx);
      await this.events.record(
        { eventType: 'PASSWORD_CHANGED', actorId: userId, entityType: 'user', entityId: userId },
        tx,
      );
    });
  }
}
