import { SetMetadata } from '@nestjs/common';

export const REQUIRED_PERMISSIONS = 'requiredPermissions';
export const REQUIRED_SCOPES = 'requiredScopes';

/** Người dùng phải có TẤT CẢ permission liệt kê. */
export const RequirePermissions = (...codes: string[]) => SetMetadata(REQUIRED_PERMISSIONS, codes);
/** Service token phải có TẤT CẢ scope liệt kê. */
export const RequireScopes = (...scopes: string[]) => SetMetadata(REQUIRED_SCOPES, scopes);
