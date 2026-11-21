import { Transform } from 'class-transformer';

/** Chuẩn hóa mã (zone/station): trim + viết hoa; sau đó validate bằng CODE_PATTERN. */
export const UpperCode = () => Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value));
export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export const CODE_PATTERN = /^[A-Z0-9-]{2,16}$/;
