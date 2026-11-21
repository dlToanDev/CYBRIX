import { calculateFee, computeActiveSeconds } from './billing';

const t0 = new Date('2026-11-22T03:00:00Z');
const plus = (s: number) => new Date(t0.getTime() + s * 1000);

describe('calculateFee', () => {
  it('TC-03: 90 phút × 10.000đ/giờ = 15.000', () => expect(calculateFee(5400, 10000)).toBe(15000));
  it('làm tròn lên 1 VND: 1 giây → 3', () => expect(calculateFee(1, 10000)).toBe(3));
  it('0 giây → 0', () => expect(calculateFee(0, 10000)).toBe(0));
  it('VIP 1 giờ = 15.000', () => expect(calculateFee(3600, 15000)).toBe(15000));
  it('số lớn không mất chính xác (30 ngày × 1.000.000đ/giờ)', () => expect(calculateFee(30 * 86400, 1_000_000)).toBe(720_000_000));
  it('rate không nguyên → RangeError', () => expect(() => calculateFee(10, 100.5)).toThrow(RangeError));
  it('giây âm → RangeError', () => expect(() => calculateFee(-1, 10000)).toThrow(RangeError));
  it('rate 0 → RangeError', () => expect(() => calculateFee(10, 0)).toThrow(RangeError));
  it('NaN → RangeError', () => expect(() => calculateFee(Number.NaN, 10000)).toThrow(RangeError));
});

describe('computeActiveSeconds', () => {
  it('trừ thời gian tạm dừng đã cộng dồn', () => expect(computeActiveSeconds(t0, plus(5400), 600)).toBe(4800));
  it('đang PAUSED lúc kết thúc → trừ thêm khoảng từ pausedAt', () => expect(computeActiveSeconds(t0, plus(100), 0, plus(40))).toBe(40));
  it('bỏ phần lẻ mili-giây', () => expect(computeActiveSeconds(t0, new Date(t0.getTime() + 1999), 0)).toBe(1));
  it('kẹp ≥ 0 khi đồng hồ lệch', () => expect(computeActiveSeconds(plus(10), t0, 0)).toBe(0));
});
