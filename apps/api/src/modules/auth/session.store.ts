import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomToken, sha256 } from '../../common/crypto';
import { ENV, Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';

const TOUCH_INTERVAL_MS = 60_000;

export type ValidSession = Prisma.AuthSessionGetPayload<{
  include: { user: { include: { role: { include: { permissions: { include: { permission: true } } } } } } };
}>;

@Injectable()
export class SessionStore {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Tạo phiên đăng nhập; DB chỉ lưu sha256 của token. */
  async create(userId: string, ip?: string, userAgent?: string, tx?: Prisma.TransactionClient) {
    const token = randomToken();
    const csrfToken = randomToken();
    const session = await (tx ?? this.prisma).authSession.create({
      data: {
        userId,
        tokenHash: sha256(token),
        csrfTokenHash: sha256(csrfToken),
        expiresAt: new Date(Date.now() + this.env.SESSION_ABSOLUTE_HOURS * 3600_000),
        ip: ip ?? null,
        userAgent: userAgent?.slice(0, 300) ?? null,
      },
    });
    return { session, token, csrfToken };
  }

  /** Trả phiên còn hiệu lực (chưa revoke, chưa hết hạn tuyệt đối/idle, user ACTIVE) hoặc null. */
  async validate(token: string): Promise<ValidSession | null> {
    const s = await this.prisma.authSession.findUnique({
      where: { tokenHash: sha256(token) },
      include: {
        user: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
    });
    if (!s || s.revokedAt) return null;
    const now = Date.now();
    const idleLimit = s.lastSeenAt.getTime() + this.env.SESSION_IDLE_MINUTES * 60_000;
    if (s.expiresAt.getTime() <= now || idleLimit <= now || s.user.status !== 'ACTIVE') {
      await this.revoke(s.id);
      return null;
    }
    if (now - s.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.authSession.update({ where: { id: s.id }, data: { lastSeenAt: new Date(now) } });
    }
    return s;
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(
    userId: string,
    exceptSessionId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await (tx ?? this.prisma).authSession.updateMany({
      where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
      data: { revokedAt: new Date() },
    });
  }
}
