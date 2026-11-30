import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Errors } from '../../common/errors';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PasswordService } from '../auth/password.service';
import { SessionStore } from '../auth/session.store';

@Injectable()
export class CustomerAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionStore,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async get(customerId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { userId: true },
    });
    if (!customer) throw Errors.notFound('Không tìm thấy khách hàng');
    if (!customer.userId) return { account: null };
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: customer.userId },
      include: { role: true },
    });
    this.assertCustomerRole(user.role.code);
    const now = new Date();
    const [lastLogin, activeLoginSessions] = await Promise.all([
      this.prisma.systemEvent.findFirst({
        where: { actorId: user.id, eventType: 'AUTH_LOGIN_SUCCESS' },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        select: { occurredAt: true },
      }),
      this.prisma.authSession.count({
        where: {
          userId: user.id,
          revokedAt: null,
          expiresAt: { gt: now },
          lastSeenAt: { gt: new Date(now.getTime() - this.env.SESSION_IDLE_MINUTES * 60_000) },
        },
      }),
    ]);
    return {
      account: {
        username: user.username,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
        passwordChangedAt: user.passwordChangedAt?.toISOString() ?? null,
        lockedUntil: user.lockedUntil?.toISOString() ?? null,
        failedLoginCount: user.failedLoginCount,
        lastLoginAt: lastLogin?.occurredAt.toISOString() ?? null,
        activeLoginSessions: user.status === 'LOCKED' ? 0 : activeLoginSessions,
      },
    };
  }

  async resetPassword(actorId: string, customerId: string, newPassword: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockTarget(tx, actorId, customerId);
      const violation = this.passwords.policyViolation(newPassword, user.username);
      if (violation)
        throw Errors.unprocessable(
          'VALIDATION_FAILED',
          'Mật khẩu cần 10–128 ký tự và không chứa tên đăng nhập',
          [{ field: 'newPassword', constraints: [violation] }],
        );
      const passwordHash = await this.passwords.hash(newPassword);
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, passwordChangedAt: new Date(), failedLoginCount: 0, lockedUntil: null },
      });
      await this.sessions.revokeAllForUser(user.id, undefined, tx);
      await this.audit.log(
        {
          actorId,
          action: 'PASSWORD_RESET',
          entityType: 'user',
          entityId: user.id,
          after: { customerId, username: user.username, loginSessionsRevoked: true },
        },
        tx,
      );
      return { username: user.username, status: user.status };
    });
  }

  async setLocked(actorId: string, customerId: string, locked: boolean) {
    return this.prisma.$transaction(async (tx) => {
      const user = await this.lockTarget(tx, actorId, customerId);
      const updated = await tx.user.update({
        where: { id: user.id },
        data: locked ? { status: 'LOCKED' } : { status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null },
      });
      if (locked) await this.sessions.revokeAllForUser(user.id, undefined, tx);
      await this.audit.log(
        {
          actorId,
          action: locked ? 'USER_LOCKED' : 'USER_UNLOCKED',
          entityType: 'user',
          entityId: user.id,
          before: { status: user.status },
          after: { customerId, username: user.username, status: updated.status },
        },
        tx,
      );
      return { username: updated.username, status: updated.status };
    });
  }

  private assertCustomerRole(role: string) {
    if (role !== 'CUSTOMER')
      throw Errors.conflict(
        'CUSTOMER_ACCOUNT_ROLE_MISMATCH',
        'Tài khoản liên kết không còn là tài khoản khách. Cần Admin kiểm tra phân quyền',
      );
  }

  private async lockTarget(tx: Prisma.TransactionClient, actorId: string, customerId: string) {
    await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
    const customer = await tx.customer.findUnique({ where: { id: customerId }, select: { userId: true } });
    if (!customer) throw Errors.notFound('Không tìm thấy khách hàng');
    if (!customer.userId)
      throw Errors.conflict('CUSTOMER_ACCOUNT_MISSING', 'Khách chưa được cấp tài khoản đăng nhập');
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${customer.userId}::uuid FOR UPDATE`;
    const user = await tx.user.findUniqueOrThrow({ where: { id: customer.userId }, include: { role: true } });
    this.assertCustomerRole(user.role.code);
    if (actorId === user.id)
      throw Errors.conflict('CONFLICT', 'Hãy đổi mật khẩu của chính bạn tại mục Đổi mật khẩu');
    return user;
  }
}
