import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { safeEqual, sha256 } from '../crypto';
import { Errors } from '../errors';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Double-submit CSRF: method ghi của user (cookie) phải gửi X-CSRF-Token khớp phiên. Service bearer bỏ qua. */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<Request>();
    if (SAFE.has(req.method) || req.actor?.kind !== 'user') return true;
    const header = req.get('x-csrf-token');
    if (!header || !safeEqual(sha256(header), req.actor.csrfTokenHash)) throw Errors.csrf();
    return true;
  }
}
