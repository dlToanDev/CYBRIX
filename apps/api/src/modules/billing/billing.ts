/**
 * Hàm tính tiền thuần (không I/O) — nguồn sự thật duy nhất cho phí phiên chơi.
 * Thời gian tính theo giây; tiền VND số nguyên, làm tròn LÊN 1 VND.
 */

function assertNonNegativeInt(name: string, v: number): void {
  if (!Number.isSafeInteger(v) || v < 0) throw new RangeError(`${name} phải là số nguyên ≥ 0`);
}

/** Số giây chơi thực = (kết thúc − bắt đầu) − tổng tạm dừng − (đang tạm dừng ? kết thúc − pausedAt : 0), kẹp ≥ 0. */
export function computeActiveSeconds(startedAt: Date, endedAt: Date, totalPausedSeconds: number, pausedAt?: Date | null): number {
  assertNonNegativeInt('totalPausedSeconds', totalPausedSeconds);
  const elapsed = Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000);
  const pausedNow = pausedAt ? Math.max(0, Math.floor((endedAt.getTime() - pausedAt.getTime()) / 1000)) : 0;
  return Math.max(0, elapsed - totalPausedSeconds - pausedNow);
}

/** ceil(activeSeconds × rate / 3600), tính bằng BigInt để không mất chính xác. */
export function calculateFee(activeSeconds: number, ratePerHourVnd: number): number {
  assertNonNegativeInt('activeSeconds', activeSeconds);
  if (!Number.isSafeInteger(ratePerHourVnd) || ratePerHourVnd <= 0) throw new RangeError('ratePerHourVnd phải là số nguyên > 0');
  const num = BigInt(activeSeconds) * BigInt(ratePerHourVnd);
  const fee = (num + 3599n) / 3600n;
  return Number(fee);
}
