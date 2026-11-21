import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Khi ENFORCE_HTTPS=true: request không phải HTTPS (theo req.secure, cần TRUST_PROXY sau reverse proxy)
 * → GET/HEAD chuyển hướng 308 sang https, method ghi bị từ chối 403 HTTPS_REQUIRED.
 */
export function httpsOnly(publicBaseUrl?: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.secure) return next();
    if (req.method === 'GET' || req.method === 'HEAD') {
      const base = publicBaseUrl ?? `https://${req.hostname}`;
      return res.redirect(308, `${base}${req.originalUrl}`);
    }
    res.status(403).json({
      error: { code: 'HTTPS_REQUIRED', message: 'Yêu cầu phải dùng HTTPS', requestId: res.getHeader('x-request-id') ?? '', details: [] },
    });
  };
}
