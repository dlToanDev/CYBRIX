import { EventSource, Prisma, Severity } from '@prisma/client';

/** Bộ lọc log dùng chung cho mọi thống kê dựa trên `system_events`. Khoảng thời gian nửa mở [from, to). */
export interface EventLogFilter {
  from: Date;
  to: Date;
  severity?: Severity;
  source?: EventSource;
  zone?: string;
  eventType?: string;
}

export interface EventFilterOptions {
  /** Loại sự kiện mà thống kê cần; giao với `filter.eventType` (không ghi đè). */
  eventTypes?: readonly string[];
  /** Nguồn mà thống kê cần; giao với `filter.source`. */
  source?: EventSource;
}

/**
 * Loại sự kiện hiệu lực = giao giữa loại thống kê cần và loại người dùng chọn.
 * null = không giới hạn; [] = giao rỗng (thống kê chắc chắn bằng 0).
 */
export function effectiveEventTypes(userType: string | undefined, required?: readonly string[]): string[] | null {
  if (!required) return userType ? [userType] : null;
  const uniq = [...new Set(required)];
  return userType ? uniq.filter((t) => t === userType) : uniq;
}

/**
 * Khu vực của một system_event không được lưu trực tiếp (schema không có cột zone và không luồng ghi
 * log nào đặt zone vào metadata). Suy ra qua thực thể mà log tham chiếu:
 *  - zone           → zones.id
 *  - station        → stations.zone_id
 *  - seat           → seats.zone_id
 *  - gaming_session → gaming_sessions.station_id → stations.zone_id
 *  - payment        → payments.session_id → gaming_sessions → stations.zone_id
 * Log của thực thể không gắn khu vực (user, customer, camera, …) bị loại khi lọc theo zone.
 * `zone` là mã khu vực (zones.code), so khớp chính xác.
 */
function zoneClause(zone: string): Prisma.Sql {
  return Prisma.sql`(
    (e.entity_type = 'zone' AND e.entity_id IN (SELECT z.id::text FROM zones z WHERE z.code = ${zone}))
    OR (e.entity_type = 'station' AND e.entity_id IN (
      SELECT s.id::text FROM stations s JOIN zones z ON z.id = s.zone_id WHERE z.code = ${zone}))
    OR (e.entity_type = 'seat' AND e.entity_id IN (
      SELECT se.id::text FROM seats se JOIN zones z ON z.id = se.zone_id WHERE z.code = ${zone}))
    OR (e.entity_type = 'gaming_session' AND e.entity_id IN (
      SELECT gs.id::text FROM gaming_sessions gs JOIN stations s ON s.id = gs.station_id
      JOIN zones z ON z.id = s.zone_id WHERE z.code = ${zone}))
    OR (e.entity_type = 'payment' AND e.entity_id IN (
      SELECT p.id::text FROM payments p JOIN gaming_sessions gs ON gs.id = p.session_id
      JOIN stations s ON s.id = gs.station_id JOIN zones z ON z.id = s.zone_id WHERE z.code = ${zone}))
  )`;
}

/**
 * Điều kiện WHERE (alias bảng `e`) đã tham số hóa: mọi giá trị người dùng đi qua placeholder của Prisma.sql.
 */
export function buildEventWhere(filter: EventLogFilter, opts: EventFilterOptions = {}): Prisma.Sql {
  const conds: Prisma.Sql[] = [
    Prisma.sql`e.occurred_at >= ${filter.from}`,
    Prisma.sql`e.occurred_at < ${filter.to}`,
  ];
  if (filter.severity) conds.push(Prisma.sql`e.severity::text = ${filter.severity}`);

  if (opts.source && filter.source && opts.source !== filter.source) conds.push(Prisma.sql`FALSE`);
  const source = opts.source ?? filter.source;
  if (source) conds.push(Prisma.sql`e.source::text = ${source}`);

  const types = effectiveEventTypes(filter.eventType, opts.eventTypes);
  if (types !== null) {
    conds.push(types.length ? Prisma.sql`e.event_type IN (${Prisma.join(types)})` : Prisma.sql`FALSE`);
  }
  if (filter.zone) conds.push(zoneClause(filter.zone));
  return Prisma.sql`WHERE ${Prisma.join(conds, ' AND ')}`;
}
