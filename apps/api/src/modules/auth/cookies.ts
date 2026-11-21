import type { CookieOptions, Response } from 'express';
import type { Env } from '../../config/env';

export const SESSION_COOKIE = 'cg_sid';
export const CSRF_COOKIE = 'cg_csrf';

function base(env: Env): CookieOptions {
  return { sameSite: 'lax', secure: env.COOKIE_SECURE, path: '/', maxAge: env.SESSION_ABSOLUTE_HOURS * 3600_000 };
}

export function setAuthCookies(res: Response, env: Env, token: string, csrfToken: string): void {
  res.cookie(SESSION_COOKIE, token, { ...base(env), httpOnly: true });
  res.cookie(CSRF_COOKIE, csrfToken, { ...base(env), httpOnly: false });
}

export function clearAuthCookies(res: Response, env: Env): void {
  const { maxAge: _maxAge, ...opts } = base(env);
  res.clearCookie(SESSION_COOKIE, { ...opts, httpOnly: true });
  res.clearCookie(CSRF_COOKIE, opts);
}
