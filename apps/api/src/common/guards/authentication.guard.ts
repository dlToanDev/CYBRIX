import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { sha256 } from '../crypto';
import { IS_PUBLIC } from '../decorators/public.decorator';
import { Errors } from '../errors';
import { PrismaService } from '../../prisma/prisma.service';
import { SessionStore } from '../../modules/auth/session.store';
import { SESSION_COOKIE } from '../../modules/auth/cookies';

/**
 * Xác định actor: Bearer service token → ServiceActor; cookie cg_sid → UserActor.
 * Route @Public() bỏ qua; còn lại thiếu/sai xác thực → 401.
 */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionStore,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest<Request>();

    const auth = req.get('authorization');
    if (auth) {
      const m = /^Bearer\s+(\S+)$/i.exec(auth);
      if (!m) throw Errors.unauthenticated();
      const st = await this.prisma.serviceToken.findUnique({ where: { tokenHash: sha256(m[1]) } });
      if (!st || st.revokedAt) throw Errors.unauthenticated();
      req.actor = { kind: 'service', id: st.id, name: st.name, scopes: new Set(st.scopes) };
      return true;
    }

    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!token) throw Errors.unauthenticated();
    const s = await this.sessions.validate(token);
    if (!s) throw Errors.unauthenticated();
    req.actor = {
      kind: 'user',
      id: s.user.id,
      username: s.user.username,
      role: s.user.role.code,
      permissions: new Set(s.user.role.permissions.map((rp) => rp.permission.code)),
      sessionId: s.id,
      csrfTokenHash: s.csrfTokenHash,
    };
    return true;
  }
}
