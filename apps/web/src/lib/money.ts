export const TOP_UP_AMOUNT_ERROR = 'Số tiền phải là số nguyên từ 1.000 đến 10.000.000';

/** "50.000" / "50 000" / "50000" → 50000; invalid or out-of-range → null. */
export function parseVnd(input: string): number | null {
  const value = input.replace(/[.\s]/g, '');
  if (!/^\d+$/.test(value)) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 1_000 && amount <= 10_000_000 ? amount : null;
}
