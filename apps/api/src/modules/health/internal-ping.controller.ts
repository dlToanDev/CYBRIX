import { Controller, HttpCode, Post } from '@nestjs/common';
import { RequireScopes } from '../../common/decorators/require.decorator';

/** Endpoint nội bộ tối thiểu để kiểm chứng xác thực service token (SEC-06). */
@Controller('internal')
export class InternalPingController {
  @Post('ping')
  @HttpCode(200)
  @RequireScopes('health:read')
  ping() {
    return { ok: true };
  }
}
