import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';

export interface AnalyticsOverview {
  kpis: {
    activeSessions: number;
    loginFailures: number;
    openAlerts: number;
    deniedRatio: number;
    seatMismatches: number;
  };
  eventsByHour: {
    hour: number;
    INFO: number;
    LOW: number;
    MEDIUM: number;
    HIGH: number;
    CRITICAL: number;
  }[];
  loginFailureHistogram: {
    bucket: string;
    count: number;
  }[];
  topAccounts: {
    masked: string;
    count: number;
  }[];
  alertResolution: {
    medianMinutes: number;
    p90Minutes: number;
  };
  isSimulatedIncluded: boolean;
}

export function AnalyticsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [severity, setSeverity] = useState('');
  const [source, setSource] = useState('');
  const [zone, setZone] = useState('');
  const [eventType, setEventType] = useState('');

  // Accessible view toggles for charts
  const [showHourlyTable, setShowHourlyTable] = useState(false);
  const [showHistogramTable, setShowHistogramTable] = useState(false);

  const queryParams = new URLSearchParams();
  if (from) queryParams.set('from', new Date(from).toISOString());
  if (to) queryParams.set('to', new Date(to).toISOString());
  if (severity) queryParams.set('severity', severity);
  if (source) queryParams.set('source', source);
  if (zone) queryParams.set('zone', zone);
  if (eventType) queryParams.set('eventType', eventType);

  const q = useQuery({
    queryKey: ['analytics', 'overview', queryParams.toString()],
    queryFn: () =>
      apiFetch<AnalyticsOverview>(
        `/analytics/overview${queryParams.toString() ? `?${queryParams.toString()}` : ''}`,
      ),
  });

  const data = q.data;

  const isEmpty =
    !data ||
    (Array.isArray(data) && data.length === 0) ||
    (Array.isArray(data?.eventsByHour) && data.eventsByHour.length === 0) ||
    (!data.topAccounts?.length &&
      !data.eventsByHour?.some(
        (e) => (e.INFO || 0) + (e.LOW || 0) + (e.MEDIUM || 0) + (e.HIGH || 0) + (e.CRITICAL || 0) > 0,
      ) &&
      (data.kpis?.loginFailures ?? 0) === 0 &&
      (data.kpis?.seatMismatches ?? 0) === 0 &&
      (data.kpis?.openAlerts ?? 0) === 0 &&
      (data.kpis?.activeSessions ?? 0) === 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Phân tích dữ liệu & An ninh</h1>
          {data?.isSimulatedIncluded && (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              Bao gồm dữ liệu mô phỏng
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <label htmlFor="filter-from" className="block text-xs font-medium text-slate-600">
            Từ ngày
          </label>
          <input
            id="filter-from"
            type="date"
            className="input mt-1"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="filter-to" className="block text-xs font-medium text-slate-600">
            Đến ngày
          </label>
          <input
            id="filter-to"
            type="date"
            className="input mt-1"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="filter-severity" className="block text-xs font-medium text-slate-600">
            Mức độ
          </label>
          <select
            id="filter-severity"
            className="input mt-1"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="INFO">INFO</option>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-source" className="block text-xs font-medium text-slate-600">
            Nguồn
          </label>
          <select
            id="filter-source"
            className="input mt-1"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="">Tất cả</option>
            <option value="API">API</option>
            <option value="VISION">VISION</option>
            <option value="WORKER">WORKER</option>
            <option value="ANALYTICS">ANALYTICS</option>
            <option value="SIMULATED">SIMULATED</option>
          </select>
        </div>
        <div>
          <label htmlFor="filter-zone" className="block text-xs font-medium text-slate-600">
            Khu vực
          </label>
          <input
            id="filter-zone"
            type="text"
            placeholder="Mã khu vực..."
            className="input mt-1"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="filter-event-type" className="block text-xs font-medium text-slate-600">
            Loại sự kiện
          </label>
          <input
            id="filter-event-type"
            type="text"
            placeholder="AUTH_LOGIN_FAILED..."
            className="input mt-1"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setFrom('');
            setTo('');
            setSeverity('');
            setSource('');
            setZone('');
            setEventType('');
          }}
        >
          Đặt lại
        </button>
        <button type="button" className="btn-primary" onClick={() => void q.refetch()}>
          Làm mới
        </button>
      </div>

      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : isEmpty ? (
        <EmptyState message="Chưa có dữ liệu trong khoảng thời gian này" />
      ) : (
        <div className="space-y-6">
          {/* 5 KPI cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <KpiCard label="Phiên đang hoạt động" value={String(data.kpis?.activeSessions ?? 0)} />
            <KpiCard label="Đăng nhập thất bại" value={String(data.kpis?.loginFailures ?? 0)} />
            <KpiCard label="Cảnh báo đang mở" value={String(data.kpis?.openAlerts ?? 0)} />
            <KpiCard
              label="Tỷ lệ từ chối"
              value={`${(((data.kpis?.deniedRatio ?? 0) * 100)).toFixed(1)}%`}
            />
            <KpiCard label="Bất thường chỗ ngồi" value={String(data.kpis?.seatMismatches ?? 0)} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Events By Hour */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-800">
                    Sự kiện theo giờ (Asia/Ho_Chi_Minh)
                  </h2>
                  <p className="text-xs text-slate-500">Phân bố mức độ nghiêm trọng trong ngày</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => setShowHourlyTable((prev) => !prev)}
                >
                  {showHourlyTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
                </button>
              </div>

              {showHourlyTable ? (
                <div className="max-h-64 overflow-y-auto">
                  <table
                    className="w-full text-left text-xs"
                    aria-label="Bảng sự kiện theo giờ"
                  >
                    <thead className="border-b bg-slate-50 text-slate-600">
                      <tr>
                        <th className="p-2">Giờ</th>
                        <th className="p-2">INFO</th>
                        <th className="p-2">LOW</th>
                        <th className="p-2">MEDIUM</th>
                        <th className="p-2">HIGH</th>
                        <th className="p-2">CRITICAL</th>
                        <th className="p-2">Tổng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.eventsByHour.map((r) => {
                        const total = r.INFO + r.LOW + r.MEDIUM + r.HIGH + r.CRITICAL;
                        return (
                          <tr key={r.hour}>
                            <td className="p-2 font-mono">{String(r.hour).padStart(2, '0')}:00</td>
                            <td className="p-2 text-slate-600">{r.INFO}</td>
                            <td className="p-2 text-emerald-600">{r.LOW}</td>
                            <td className="p-2 text-amber-600">{r.MEDIUM}</td>
                            <td className="p-2 text-orange-600">{r.HIGH}</td>
                            <td className="p-2 text-rose-600">{r.CRITICAL}</td>
                            <td className="p-2 font-semibold">{total}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex h-56 items-end gap-1 pt-6 pb-2">
                  {data.eventsByHour.map((r) => {
                    const total = r.INFO + r.LOW + r.MEDIUM + r.HIGH + r.CRITICAL;
                    const maxVal = Math.max(
                      1,
                      ...data.eventsByHour.map((h) => h.INFO + h.LOW + h.MEDIUM + h.HIGH + h.CRITICAL),
                    );
                    const heightPercent = Math.min(100, Math.round((total / maxVal) * 100));
                    return (
                      <div
                        key={r.hour}
                        className="group relative flex flex-1 flex-col items-center justify-end h-full"
                        title={`${r.hour}:00 - Tổng: ${total} (CRIT: ${r.CRITICAL}, HIGH: ${r.HIGH}, MED: ${r.MEDIUM}, LOW: ${r.LOW}, INFO: ${r.INFO})`}
                      >
                        <div
                          className="w-full rounded-t bg-blue-500 hover:bg-blue-600 transition-all"
                          style={{ height: `${heightPercent}%`, minHeight: total > 0 ? '4px' : '0' }}
                        />
                        <span className="mt-1 text-[10px] text-slate-400">
                          {r.hour % 3 === 0 ? `${r.hour}h` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Login Failure Histogram */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-800">
                    Phân bố đăng nhập thất bại
                  </h2>
                  <p className="text-xs text-slate-500">Số tài khoản theo khoảng lần thử lỗi</p>
                </div>
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => setShowHistogramTable((prev) => !prev)}
                >
                  {showHistogramTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
                </button>
              </div>

              {showHistogramTable ? (
                <table
                  className="w-full text-left text-xs"
                  aria-label="Bảng phân bố đăng nhập thất bại"
                >
                  <thead className="border-b bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2">Khoảng lần thử</th>
                      <th className="p-2">Số tài khoản</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.loginFailureHistogram.map((h) => (
                      <tr key={h.bucket}>
                        <td className="p-2 font-medium">{h.bucket}</td>
                        <td className="p-2 font-semibold text-slate-800">{h.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="space-y-4 pt-4">
                  {data.loginFailureHistogram.map((h) => {
                    const maxCount = Math.max(
                      1,
                      ...data.loginFailureHistogram.map((b) => b.count),
                    );
                    const widthPercent = Math.min(100, Math.round((h.count / maxCount) * 100));
                    return (
                      <div key={h.bucket} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{h.bucket} lần thử</span>
                          <span className="font-semibold text-slate-900">{h.count} tài khoản</span>
                        </div>
                        <div className="h-4 w-full rounded bg-slate-100">
                          <div
                            className="h-4 rounded bg-rose-500"
                            style={{ width: `${widthPercent}%`, minWidth: h.count > 0 ? '8px' : '0' }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Accounts */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-base font-semibold text-slate-800">Top tài khoản hoạt động</h2>
              <p className="mb-3 text-xs text-slate-500">
                Tài khoản có nhiều sự kiện nhất (đã che danh tính)
              </p>
              {data.topAccounts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">Không có dữ liệu tài khoản</p>
              ) : (
                <table className="w-full text-left text-xs" aria-label="Bảng top tài khoản">
                  <thead className="border-b bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2">Tài khoản (đã che)</th>
                      <th className="p-2 text-right">Số sự kiện</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.topAccounts.map((a, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-mono font-medium text-slate-700">{a.masked}</td>
                        <td className="p-2 text-right font-semibold text-slate-900">{a.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Alert Resolution Times */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-base font-semibold text-slate-800">Thời gian xử lý cảnh báo</h2>
              <p className="mb-4 text-xs text-slate-500">
                Thống kê thời gian từ lúc tạo đến lúc đóng cảnh báo
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-md border border-slate-100 bg-slate-50 p-4 text-center">
                  <div className="text-xs uppercase text-slate-500">Trung vị (Median)</div>
                  <div className="mt-2 text-3xl font-semibold text-blue-600">
                    {data.alertResolution?.medianMinutes ?? 0}
                    <span className="text-sm font-normal text-slate-500"> phút</span>
                  </div>
                </div>
                <div className="rounded-md border border-slate-100 bg-slate-50 p-4 text-center">
                  <div className="text-xs uppercase text-slate-500">Phân vị 90 (P90)</div>
                  <div className="mt-2 text-3xl font-semibold text-purple-600">
                    {data.alertResolution?.p90Minutes ?? 0}
                    <span className="text-sm font-normal text-slate-500"> phút</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs uppercase text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{value}</div>
    </div>
  );
}
