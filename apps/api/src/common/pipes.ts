import { ParseUUIDPipe } from '@nestjs/common';
import { Errors } from './errors';

/** :id phải là UUID, sai định dạng → 422 VALIDATION_FAILED. */
export const UuidParam = new ParseUUIDPipe({
  exceptionFactory: () =>
    Errors.unprocessable('VALIDATION_FAILED', 'Mã định danh không hợp lệ', [{ field: 'id', constraints: ['isUuid'] }]),
});
