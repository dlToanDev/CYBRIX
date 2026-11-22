import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0'])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  APP_TIMEZONE: z.string().default('Asia/Ho_Chi_Minh'),
  COOKIE_SECURE: bool,
  SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(30),
  SESSION_ABSOLUTE_HOURS: z.coerce.number().int().positive().default(12),
  LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(10),
  LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  ENFORCE_HTTPS: bool,
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  PUBLIC_BASE_URL: z.string().url().startsWith('https://').optional(),
  SEAT_MISMATCH_THRESHOLD_SECONDS: z.coerce.number().int().positive().default(180),
  CAMERA_SECRET_KEY: z.preprocess((v) => v === '' ? undefined : v, z.string().regex(/^[A-Za-z0-9+/]{43}=$/).optional()),
  SEAT_MONITOR_INTERVAL_MS: z.coerce.number().int().positive().default(15000),
  CAMERA_STALE_SECONDS: z.coerce.number().int().positive().default(30),
});

export type Env = z.infer<typeof EnvSchema>;

/** Đọc + kiểm tra biến môi trường. Lỗi chỉ liệt kê TÊN biến, không in giá trị. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${names}`);
  }
  return parsed.data;
}

export const ENV = Symbol('ENV');
