import type { SeedEnv } from '../../prisma/seed-lib';

/** Mật khẩu/token chỉ dùng trong test (không phải secret thật). */
export const TEST_SEED: Required<SeedEnv> = {
  NODE_ENV: 'test',
  SEED_ADMIN_PASSWORD: 'Admin-pass-123',
  SEED_STAFF_PASSWORD: 'Staff-pass-123',
  SEED_CUSTOMER_PASSWORD: 'Customer-pass-123',
  SEED_VISION_TOKEN: 'cgs_vision_test_token',
  SEED_WORKER_TOKEN: 'cgs_worker_test_token',
  SEED_ANALYTICS_TOKEN: 'cgs_analytics_test_token',
  SEED_SEATSYNC_TOKEN: 'cgs_seatsync_test_token',
};
