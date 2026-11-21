import { HttpStatus, ValidationError, ValidationPipe } from '@nestjs/common';
import { AppError } from './errors';

function flatten(errors: ValidationError[], parent = ''): { field: string; constraints: string[] }[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    const own = e.constraints ? [{ field, constraints: Object.keys(e.constraints) }] : [];
    return [...own, ...flatten(e.children ?? [], field)];
  });
}

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new AppError('VALIDATION_FAILED', 'Dữ liệu không hợp lệ', HttpStatus.UNPROCESSABLE_ENTITY, flatten(errors)),
  });
}
