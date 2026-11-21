import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Route không cần đăng nhập. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
