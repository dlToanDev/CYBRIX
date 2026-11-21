import { Payment } from '@prisma/client';

export const toPaymentDto = (p: Payment) => ({
  id: p.id,
  sessionId: p.sessionId,
  customerId: p.customerId,
  method: p.method,
  status: p.status,
  amountVnd: Number(p.amountVnd),
  confirmedBy: p.confirmedBy,
  confirmedAt: p.confirmedAt?.toISOString() ?? null,
  isSimulated: p.isSimulated,
  createdAt: p.createdAt.toISOString(),
});
export type PaymentDto = ReturnType<typeof toPaymentDto>;
