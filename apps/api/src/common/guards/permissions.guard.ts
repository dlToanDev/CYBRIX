import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { EventsService } from '../../modules/events/events.service';
import { IS_PUBLIC } from '../decorators/public.decorator';
import { REQUIRED_PERMISSIONS, REQUIRED_SCOPES } from '../decorators/require.decorator';
import { Errors } from '../errors';

/**
 * - User: cần đủ @RequirePermissions (nếu route không khai báo → chỉ cần đăng nhập).
 * - Service: chỉ vào được route có @RequireScopes và phải đủ scope.
 * Route khai báo cả hai → chấp nhận actor loại nào thỏa điều kiện của loại đó.
 * Từ chối → 403 + event ACCESS_DENIED.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly events: EventsService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const req = ctx.switchToHttp().getRequest<Request>();
    const actor = req.actor;
    if (!actor) throw Errors.unauthenticated();

    const perms = this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_PERMISSIONS, targets);
    const scopes = this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_SCOPES, targets);

    let required: string[];
    let ok: boolean;
    if (actor.kind === 'user') {
      required = perms ?? [];
      ok = scopes && !perms ? false : required.every((p) => actor.permissions.has(p));
    } else {
      required = scopes ?? [];
      ok = scopes !== undefined && required.every((s) => actor.scopes.has(s));
    }
    if (ok) return true;

    await this.events.record({
      eventType: 'ACCESS_DENIED',
      actorId: actor.id,
      actorType: actor.kind === 'user' ? 'USER' : 'SERVICE',
      metadata: { method: req.method, path: req.originalUrl.split('?')[0], required },
    });
    throw Errors.forbidden();
  }
}
