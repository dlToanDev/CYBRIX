import { HttpException, HttpStatus } from '@nestjs/common';

/** Lỗi nghiệp vụ có mã ổn định (docs/api/errors.md). */
export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: HttpStatus,
    public readonly details: unknown[] = [],
  ) {
    super({ code, message, details }, status);
  }
}

export const Errors = {
  unauthenticated: (message = 'Chưa đăng nhập hoặc phiên đã hết hạn') =>
    new AppError('UNAUTHENTICATED', message, HttpStatus.UNAUTHORIZED),
  forbidden: (message = 'Bạn không có quyền thực hiện thao tác này') =>
    new AppError('FORBIDDEN', message, HttpStatus.FORBIDDEN),
  csrf: () => new AppError('CSRF_INVALID', 'Thiếu hoặc sai CSRF token', HttpStatus.FORBIDDEN),
  notFound: (message = 'Không tìm thấy') => new AppError('NOT_FOUND', message, HttpStatus.NOT_FOUND),
  conflict: (code: string, message: string) => new AppError(code, message, HttpStatus.CONFLICT),
  unprocessable: (code: string, message: string, details: unknown[] = []) =>
    new AppError(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details),
  badRequest: (code: string, message: string) => new AppError(code, message, HttpStatus.BAD_REQUEST),
};
