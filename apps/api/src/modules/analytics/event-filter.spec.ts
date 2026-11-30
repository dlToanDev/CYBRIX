import { buildEventWhere, effectiveEventTypes } from './event-filter';
import { resolveOverviewRange } from './analytics.service';

const base = { from: new Date('2026-11-19T17:00:00.000Z'), to: new Date('2026-11-20T17:00:00.000Z') };

describe('effectiveEventTypes', () => {
  it('giao loại sự kiện thống kê với eventType người dùng chọn', () => {
    expect(effectiveEventTypes(undefined, undefined)).toBeNull();
    expect(effectiveEventTypes('X', undefined)).toEqual(['X']);
    expect(effectiveEventTypes(undefined, ['A', 'B'])).toEqual(['A', 'B']);
    expect(effectiveEventTypes('A', ['A', 'B'])).toEqual(['A']);
    expect(effectiveEventTypes('C', ['A', 'B'])).toEqual([]);
  });
});

describe('buildEventWhere', () => {
  it('tham số hóa mọi giá trị người dùng, không nối chuỗi vào SQL', () => {
    const evil = "A' OR 1=1 --";
    const sql = buildEventWhere({ ...base, severity: 'HIGH', source: 'API', zone: evil, eventType: evil });
    expect(sql.sql).not.toContain(evil);
    expect(sql.values).toEqual(expect.arrayContaining([base.from, base.to, 'HIGH', 'API', evil]));
    expect(sql.strings.join('?')).toBe(sql.sql);
    expect(sql.values).toHaveLength(10); // from, to, severity, source, eventType, zone ×5
  });

  it('cận dưới bao gồm, cận trên loại trừ', () => {
    const sql = buildEventWhere(base).sql;
    expect(sql).toContain('e.occurred_at >= ');
    expect(sql).toContain('e.occurred_at < ');
    expect(sql).not.toContain('<=');
  });

  it('giao rỗng eventType → FALSE, không ghi đè bộ lọc', () => {
    const sql = buildEventWhere({ ...base, eventType: 'ACCESS_DENIED' }, { eventTypes: ['AUTH_LOGIN_FAILED'] });
    expect(sql.sql).toContain('FALSE');
    expect(sql.values).not.toContain('AUTH_LOGIN_FAILED');
  });

  it('source thống kê khác source người dùng → FALSE', () => {
    expect(buildEventWhere({ ...base, source: 'API' }, { source: 'SIMULATED' }).sql).toContain('FALSE');
    const same = buildEventWhere({ ...base, source: 'SIMULATED' }, { source: 'SIMULATED' });
    expect(same.sql).not.toContain('FALSE');
  });

  it('zone suy ra qua thực thể (zone/station/seat/gaming_session/payment), không dùng metadata', () => {
    const sql = buildEventWhere({ ...base, zone: 'VIP' }).sql;
    for (const t of ['zone', 'station', 'seat', 'gaming_session', 'payment']) expect(sql).toContain(`'${t}'`);
    expect(sql).not.toContain('metadata');
  });
});

describe('resolveOverviewRange', () => {
  const now = new Date('2026-11-30T05:00:00.000Z');

  it('một ngày VN → [ngày-1 17:00Z, ngày 17:00Z)', () => {
    const r = resolveOverviewRange({ from: '2026-11-20', to: '2026-11-20' }, now);
    expect(r.from.toISOString()).toBe('2026-11-19T17:00:00.000Z');
    expect(r.to.toISOString()).toBe('2026-11-20T17:00:00.000Z');
  });

  it('chuyển năm', () => {
    const r = resolveOverviewRange({ from: '2026-12-31', to: '2027-01-01' }, now);
    expect(r.from.toISOString()).toBe('2026-12-30T17:00:00.000Z');
    expect(r.to.toISOString()).toBe('2027-01-01T17:00:00.000Z');
  });

  it('giới hạn 31 ngày lịch: 31 ngày OK, 32 ngày → 422', () => {
    expect(() => resolveOverviewRange({ from: '2026-11-01', to: '2026-12-01' }, now)).not.toThrow();
    expect(() => resolveOverviewRange({ from: '2026-11-01', to: '2026-12-02' }, now)).toThrow(/31 ngày/);
  });

  it('từ ngày > đến ngày → 422; ngày không tồn tại → 422', () => {
    expect(() => resolveOverviewRange({ from: '2026-11-21', to: '2026-11-20' }, now)).toThrow(/không hợp lệ/);
    expect(() => resolveOverviewRange({ from: '2026-02-30' }, now)).toThrow(/Ngày không hợp lệ/);
  });

  it('chỉ một đầu: thiếu to → now; thiếu from → to - 7 ngày', () => {
    const onlyFrom = resolveOverviewRange({ from: '2026-11-25' }, now);
    expect(onlyFrom).toEqual({ from: new Date('2026-11-24T17:00:00.000Z'), to: now });
    const onlyTo = resolveOverviewRange({ to: '2026-11-20' }, now);
    expect(onlyTo).toEqual({ from: new Date('2026-11-13T17:00:00.000Z'), to: new Date('2026-11-20T17:00:00.000Z') });
    expect(() => resolveOverviewRange({ from: '2026-12-01' }, now)).toThrow(/không hợp lệ/);
  });

  it('date-time có offset vẫn được hỗ trợ, cận trên loại trừ', () => {
    const r = resolveOverviewRange({ from: '2026-11-20T00:00:00+07:00', to: '2026-11-21T00:00:00+07:00' }, now);
    expect(r.to.getTime() - r.from.getTime()).toBe(24 * 3600 * 1000);
  });
});
