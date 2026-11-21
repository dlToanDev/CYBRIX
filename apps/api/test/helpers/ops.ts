import type { PrismaClient } from '@prisma/client';

/**
 * Dọn trạng thái vận hành giữa các test (các suite dùng chung một schema):
 * đóng mọi phiên đang mở và đưa máy về NORMAL. Không xóa bảng append-only.
 */
export async function freeAllStations(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRaw`UPDATE gaming_sessions SET status = 'ENDED', ended_at = now() WHERE status IN ('ACTIVE','PAUSED')`;
  await prisma.$executeRaw`UPDATE stations SET maintenance_status = 'NORMAL', maintenance_reason = NULL`;
}

let seq = 0;
/** Tạo khách + ví riêng cho từng test để số dư không phụ thuộc test khác. */
export async function freshCustomer(prisma: PrismaClient, name = 'Khách test') {
  seq += 1;
  return prisma.customer.create({
    data: { displayName: `${name} ${Date.now()}-${seq}`, isSimulated: true, wallet: { create: {} } },
    include: { wallet: true },
  });
}

/** Zone riêng cho test thay đổi giá (không ảnh hưởng STD/VIP của test khác). */
export async function freshZone(prisma: PrismaClient, pricePerHourVnd = 10_000, createdBy = 'test') {
  seq += 1;
  const code = `T${(Date.now() % 1e6).toString(36).toUpperCase()}${seq}`.slice(0, 8);
  const zone = await prisma.zone.create({ data: { code, name: `Zone test ${code}` } });
  const station = await prisma.station.create({ data: { zoneId: zone.id, code: `${code}-PC`, name: `${code} PC` } });
  await prisma.pricingRule.create({
    data: { zoneId: zone.id, pricePerHourVnd, startsAt: new Date('2026-01-01T00:00:00Z'), createdBy },
  });
  return { zone, station };
}
