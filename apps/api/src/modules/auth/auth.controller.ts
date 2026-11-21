import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { UserActor } from '../../common/actor';
import { CurrentActor } from '../../common/decorators/current-actor.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ENV, Env } from '../../config/env';
import { ChangePasswordDto, LoginDto } from './auth.dto';
import { AuthService, CurrentUserDto } from './auth.service';
import { clearAuthCookies, setAuthCookies } from './cookies';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Throttle({ login: {} })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { user, token, csrfToken } = await this.auth.login(dto.username, dto.password, req.ip, req.get('user-agent'));
    setAuthCookies(res, this.env, token, csrfToken);
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentActor() actor: UserActor, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(actor.sessionId, actor.id);
    clearAuthCookies(res, this.env);
  }

  @Get('me')
  me(@CurrentActor() actor: UserActor): { user: CurrentUserDto } {
    return {
      user: { id: actor.id, username: actor.username, role: actor.role, permissions: [...actor.permissions].sort() },
    };
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentActor() actor: UserActor, @Body() dto: ChangePasswordDto): Promise<void> {
    await this.auth.changePassword(actor.id, actor.sessionId, dto.currentPassword, dto.newPassword);
  }
}
