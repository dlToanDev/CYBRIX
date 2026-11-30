import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ClsServiceManager } from 'nestjs-cls';
import { AppError } from '../errors';

const DEFAULT_CODES: Record<number, [string, string]> = {
  400: ['BAD_REQUEST', 'Yêu cầu không hợp lệ'],
  401: ['UNAUTHENTICATED', 'Chưa đăng nhập hoặc phiên đã hết hạn'],
  403: ['FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'],
  404: ['NOT_FOUND', 'Không tìm thấy'],
  409: ['CONFLICT', 'Xung đột dữ liệu'],
  413: ['PAYLOAD_TOO_LARGE', 'Dữ liệu tải lên quá lớn'],
  422: ['VALIDATION_FAILED', 'Dữ liệu không hợp lệ'],
  429: ['RATE_LIMITED', 'Quá nhiều yêu cầu, vui lòng thử lại sau'],
};

/** Chuẩn hóa mọi lỗi về {error:{code,message,requestId,details}}; không lộ stack/SQL/đường dẫn. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const requestId =
      ClsServiceManager.getClsService().getId() ?? String(res.getHeader('x-request-id') ?? '');

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL';
    let message = 'Lỗi hệ thống, vui lòng thử lại sau';
    let details: unknown[] = [];

    if (exception instanceof AppError) {
      status = exception.getStatus();
      code = exception.code;
      message = (exception.getResponse() as { message: string }).message;
      details = exception.details;
    } else if (exception instanceof ThrottlerException) {
      status = 429;
      [code, message] = DEFAULT_CODES[429];
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      [code, message] = DEFAULT_CODES[status] ?? ['ERROR', 'Yêu cầu không thực hiện được'];
    } else if (isBodySizeError(exception)) {
      status = 413;
      [code, message] = DEFAULT_CODES[413];
    } else if (isBodyParserError(exception)) {
      status = 400;
      [code, message] = DEFAULT_CODES[400];
    }

    if (status >= 500) {
      this.logger.error(
        `[${requestId}] ${req.method} ${req.originalUrl} → ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    res.status(status).json({ error: { code, message, requestId, details } });
  }
}

function isBodyParserError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { type?: string }).type === 'entity.parse.failed';
}

function isBodySizeError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { type?: string }).type === 'entity.too.large';
}
