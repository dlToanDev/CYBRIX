import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Armchair,
  FlaskConical,
  Percent,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Table,
  UserX,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
import { validateDateRange } from '../../lib/vn-date';
import { LiveAnalyticsCharts } from './LiveAnalyticsCharts';
import { SEVERITY_COLORS } from './ExperimentCharts';
import { LEVELS, type Severity } from './experiment-model';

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
  /** Khoảng thời gian API thực sự dùng, nửa mở [from, to), ISO UTC. */
  range?: { from: string; to: string };
  totalEvents?: number;
  eventsByDay?: { day: string; count: number }[];
  eventsByType?: { name: string; count: number }[];
  eventsBySeverity?: { name: Severity; count: number }[];
  eventsBySource?: { name: string; count: number }[];
  activityHeatmap?: { day: string; count: number; hours: number[] }[];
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

  // "Từ ngày"/"Đến ngày" là ngày lịch Asia/Ho_Chi_Minh: gửi nguyên YYYY-MM-DD để API quy đổi
  // thành [00:00 VN ngày bắt đầu, 00:00 VN ngày sau ngày kết thúc) — không phụ thuộc timezone trình duyệt.
  const rangeError = validateDateRange(from, to);
  const queryParams = new URLSearchParams();
  if (from) queryParams.set('from', from);
  if (to) queryParams.set('to', to);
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
    enabled: rangeError === null,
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
    <section className="w-full min-w-0 space-y-5">
      {/* Title */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">Phân tích dữ liệu & An ninh</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Báo cáo trực quan hóa sự kiện, tải phòng máy và phân tích xu hướng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link to="/analytics/experiments" className="btn-primary !text-sm">
            <FlaskConical className="h-4 w-4" /> Biểu đồ thực nghiệm
          </Link>
          {data?.isSimulatedIncluded && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              <span>Bao gồm dữ liệu mô phỏng</span>
            </span>
          )}
        </div>
      </div>

      {/* Filter Card */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div>
            <label htmlFor="filter-from" className="label">
              Từ ngày
            </label>
            <input
              id="filter-from"
              type="date"
              className="input !text-xs !py-1"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="filter-to" className="label">
              Đến ngày
            </label>
            <input
              id="filter-to"
              type="date"
              className="input !text-xs !py-1"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="filter-severity" className="label">
              Mức độ
            </label>
            <select
              id="filter-severity"
              className="input !text-xs !py-1"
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
            <label htmlFor="filter-source" className="label">
              Nguồn
            </label>
            <select
              id="filter-source"
              className="input !text-xs !py-1"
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
            <label htmlFor="filter-zone" className="label">
              Khu vực
            </label>
            <input
              id="filter-zone"
              type="text"
              placeholder="Mã khu vực..."
              className="input !text-xs !py-1"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="filter-event-type" className="label">
              Loại sự kiện
            </label>
            <input
              id="filter-event-type"
              type="text"
              placeholder="AUTH_LOGIN_FAILED..."
              className="input !text-xs !py-1"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary !text-xs !py-1"
              onClick={() => {
                setFrom('');
                setTo('');
                setSeverity('');
                setSource('');
                setZone('');
                setEventType('');
              }}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Đặt lại</span>
            </button>
            <button type="button" className="btn-primary !text-xs !py-1" onClick={() => void q.refetch()}>
              <RefreshCw className="h-3 w-3" />
              <span>Làm mới</span>
            </button>
          </div>
        </div>
      </div>

      {rangeError ? (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {rangeError}
        </p>
      ) : q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : isEmpty ? (
        <EmptyState message="Chưa có dữ liệu trong khoảng thời gian này" />
      ) : (
        <div className="space-y-5">
          <p className="text-xs text-slate-500 dark:text-zinc-400" data-testid="analytics-scope-note">
            {data.range && (
              <>
                Dữ liệu log từ <strong>{formatLocal(data.range.from)}</strong> đến trước{' '}
                <strong>{formatLocal(data.range.to)}</strong> (giờ Việt Nam).{' '}
              </>
            )}
            Bộ lọc áp dụng cho KPI log, biểu đồ, histogram, top tài khoản và nhãn mô phỏng. “Phiên đang hoạt
            động” và “Cảnh báo đang mở” là trạng thái hiện tại, không theo khoảng thời gian.
          </p>
          {/* 5 KPI cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            <KpiCard
              label="Phiên đang hoạt động"
              value={String(data.kpis?.activeSessions ?? 0)}
              icon={Activity}
              tone="blue"
              hint="Hiện tại · chỉ lọc theo khu vực"
            />
            <KpiCard
              label="Đăng nhập thất bại"
              value={String(data.kpis?.loginFailures ?? 0)}
              icon={UserX}
              tone="rose"
            />
            <KpiCard
              label="Cảnh báo đang mở"
              value={String(data.kpis?.openAlerts ?? 0)}
              icon={ShieldAlert}
              tone="amber"
              hint="Hiện tại · không theo bộ lọc"
            />
            <KpiCard
              label="Tỷ lệ từ chối"
              value={`${((data.kpis?.deniedRatio ?? 0) * 100).toFixed(1)}%`}
              icon={Percent}
              tone="violet"
            />
            <KpiCard
              label="Bất thường chỗ ngồi"
              value={String(data.kpis?.seatMismatches ?? 0)}
              icon={Armchair}
              tone="orange"
            />
          </div>

          <LiveAnalyticsCharts data={data} onEventType={setEventType} onSource={setSource} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Events By Hour */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
              <div className="mb-3.5 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                    Sự kiện theo giờ (Asia/Ho_Chi_Minh)
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Phân bố mức độ nghiêm trọng trong ngày
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary !text-xs !py-0.5 !px-2"
                  onClick={() => setShowHourlyTable((prev) => !prev)}
                >
                  <Table className="h-3 w-3" />
                  <span>{showHourlyTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}</span>
                </button>
              </div>

              {showHourlyTable ? (
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs" aria-label="Bảng sự kiện theo giờ">
                    <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-500 dark:border-white/[0.06] dark:bg-zinc-900/60 dark:text-zinc-400">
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
                    <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.04]">
                      {data.eventsByHour.map((r) => {
                        const total = r.INFO + r.LOW + r.MEDIUM + r.HIGH + r.CRITICAL;
                        return (
                          <tr key={r.hour}>
                            <td className="p-2 font-mono font-medium">
                              {String(r.hour).padStart(2, '0')}:00
                            </td>
                            <td className="p-2 text-slate-500">{r.INFO}</td>
                            <td className="p-2 text-emerald-600">{r.LOW}</td>
                            <td className="p-2 text-amber-600">{r.MEDIUM}</td>
                            <td className="p-2 text-orange-600">{r.HIGH}</td>
                            <td className="p-2 text-rose-600">{r.CRITICAL}</td>
                            <td className="p-2 font-semibold text-slate-900 dark:text-zinc-100">{total}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex h-52 items-end gap-1 pt-4 pb-1">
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
                          className="flex w-full flex-col-reverse overflow-hidden rounded-sm"
                          style={{
                            height: `${heightPercent}%`,
                            minHeight: total > 0 ? '4px' : '0',
                          }}
                        >
                          {LEVELS.map((level) =>
                            total > 0 && r[level] > 0 ? (
                              <div
                                key={level}
                                style={{
                                  height: `${(r[level] / total) * 100}%`,
                                  backgroundColor: SEVERITY_COLORS[level],
                                }}
                              />
                            ) : null,
                          )}
                        </div>
                        <span className="mt-1 font-mono text-xs text-slate-400 dark:text-zinc-500">
                          {r.hour % 3 === 0 ? `${r.hour}h` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Login Failure Histogram */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
              <div className="mb-3.5 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                    Phân bố đăng nhập thất bại
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-zinc-500">
                    Số tài khoản theo khoảng lần thử lỗi
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary !text-xs !py-0.5 !px-2"
                  onClick={() => setShowHistogramTable((prev) => !prev)}
                >
                  <Table className="h-3 w-3" />
                  <span>{showHistogramTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}</span>
                </button>
              </div>

              {showHistogramTable ? (
                <table className="w-full text-left text-xs" aria-label="Bảng phân bố đăng nhập thất bại">
                  <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-500 dark:border-white/[0.06] dark:bg-zinc-900/60 dark:text-zinc-400">
                    <tr>
                      <th className="p-2">Khoảng lần thử</th>
                      <th className="p-2">Số tài khoản</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.04]">
                    {data.loginFailureHistogram.map((h) => (
                      <tr key={h.bucket}>
                        <td className="p-2 font-medium">{h.bucket}</td>
                        <td className="p-2 font-semibold text-slate-800 dark:text-zinc-100">{h.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="space-y-3 pt-3">
                  {data.loginFailureHistogram.map((h) => {
                    const maxCount = Math.max(1, ...data.loginFailureHistogram.map((b) => b.count));
                    const widthPercent = Math.min(100, Math.round((h.count / maxCount) * 100));
                    return (
                      <div key={h.bucket} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-600 dark:text-zinc-300">
                            {h.bucket} lần thử
                          </span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                            {h.count} tài khoản
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-rose-500 transition-all duration-300"
                            style={{
                              width: `${widthPercent}%`,
                              minWidth: h.count > 0 ? '6px' : '0',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Accounts */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                Top tài khoản hoạt động
              </h2>
              <p className="mb-2 text-xs text-slate-400 dark:text-zinc-500">
                Tài khoản có nhiều sự kiện nhất (đã che danh tính)
              </p>
              {data.topAccounts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">Không có dữ liệu tài khoản</p>
              ) : (
                <table className="w-full text-left text-xs" aria-label="Bảng top tài khoản">
                  <thead className="border-b bg-slate-50 text-xs font-semibold text-slate-500 dark:border-white/[0.06] dark:bg-zinc-900/60 dark:text-zinc-400">
                    <tr>
                      <th className="p-2">Tài khoản (đã che)</th>
                      <th className="p-2 text-right">Số sự kiện</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.04]">
                    {data.topAccounts.map((a, idx) => (
                      <tr key={idx}>
                        <td className="p-2 font-mono font-medium text-slate-700 dark:text-zinc-300">
                          {a.masked}
                        </td>
                        <td className="p-2 text-right font-mono font-semibold text-slate-900 dark:text-zinc-100">
                          {a.count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Alert Resolution Times */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                Thời gian xử lý cảnh báo
              </h2>
              <p className="mb-3 text-xs text-slate-400 dark:text-zinc-500">
                Cảnh báo tạo trong khoảng ngày đã chọn và đã đóng; không áp dụng mức độ, nguồn, khu vực, loại
                sự kiện
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-center dark:border-white/[0.06] dark:bg-zinc-900/50">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Trung vị (Median)
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono text-blue-600 dark:text-blue-400">
                    {data.alertResolution?.medianMinutes ?? 0}
                    <span className="text-xs font-normal text-slate-400 dark:text-zinc-500"> phút</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-center dark:border-white/[0.06] dark:bg-zinc-900/50">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Phân vị 90 (P90)
                  </div>
                  <div className="mt-1 text-2xl font-bold font-mono text-purple-600 dark:text-purple-400">
                    {data.alertResolution?.p90Minutes ?? 0}
                    <span className="text-xs font-normal text-slate-400 dark:text-zinc-500"> phút</span>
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

function KpiCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  hint,
}: {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: 'blue' | 'rose' | 'amber' | 'violet' | 'orange';
  hint?: string;
}) {
  const toneClasses = {
    blue: 'text-blue-600 bg-blue-500/10 dark:text-blue-400 dark:bg-blue-500/15',
    rose: 'text-rose-600 bg-rose-500/10 dark:text-rose-400 dark:bg-rose-500/15',
    amber: 'text-amber-600 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-500/15',
    violet: 'text-purple-600 bg-purple-500/10 dark:text-purple-400 dark:bg-purple-500/15',
    orange: 'text-orange-600 bg-orange-500/10 dark:text-orange-400 dark:bg-orange-500/15',
  };

  return (
    <div
      role="group"
      aria-label={label}
      className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-colors dark:border-white/[0.07] dark:bg-[var(--surface)]"
    >
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-400">
          {label}
        </div>
        {Icon && (
          <div className={`flex h-6 w-6 items-center justify-center rounded-md ${toneClasses[tone]}`}>
            <Icon className="h-3 w-3" />
          </div>
        )}
      </div>
      <div className="mt-1.5 text-2xl font-bold font-mono tracking-tight text-slate-900 tabular-nums dark:text-zinc-100">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-400 dark:text-zinc-500">{hint}</div>}
    </div>
  );
}
