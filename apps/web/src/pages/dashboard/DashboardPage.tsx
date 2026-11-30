import {
  ArrowDownLeft,
  ArrowRight,
  Armchair,
  CircleDollarSign,
  Clock3,
  Gamepad2,
  LayoutGrid,
  Monitor,
  Play,
  ShieldAlert,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useDashboard, useFloorPlan } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DemoBadge } from '../../components/DemoBadge';
import { ErrorState, LoadingState } from '../../components/States';
import { formatDuration, formatVnd } from '../../lib/format';
import { sessionState, SESSION_LABEL } from '../floor/labels';
import { RoomPhoto } from '../../components/Brand';

export function DashboardPage() {
  const { user } = useAuth();
  return user?.role === 'CUSTOMER' ? <Navigate to="/client" replace /> : <ManagementDashboard />;
}

function ManagementDashboard() {
  const { user, can } = useAuth();
  const q = useDashboard();
  return (
    <section className="space-y-6">
      <div className="brand-hero relative isolate flex min-h-[260px] flex-wrap items-end justify-between gap-6 overflow-hidden rounded-2xl bg-[#071426] p-6 text-white sm:p-8">
        <div className="absolute inset-0 -z-20 sm:left-[38%]">
          <RoomPhoto
            decorative
            eager
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-[center_40%]"
          />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0b1828] via-[#0b1828]/80 to-[#0b1828]/10" />
        <div className="relative">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-200">
            CYBRIX · Vận hành phòng máy
          </p>
          <h1 className="workspace-heading">Tổng quan</h1>
          <p className="mt-2 text-sm text-slate-300">
            Chào {user?.username}, đây là tình hình phòng máy hôm nay.
          </p>
        </div>
        {can('stations.read') && (
          <Link to="/floor" className="brand-hero-button relative">
            <LayoutGrid className="h-4 w-4" />
            Xem sơ đồ phòng máy
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      {!can('sessions.read') ? (
        <div className="workspace-panel p-6 text-sm">
          Chào mừng bạn đến với CYBRIX. Quản lý tài khoản của bạn tại mục Đổi mật khẩu.
        </div>
      ) : q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="workspace-muted">Tổng hợp từ dữ liệu vận hành</span>
            </div>
            {q.data.isDemoData && <DemoBadge />}
          </div>
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-5">
            <Kpi
              label="Máy đang sử dụng"
              value={String(q.data.sessionsActive + q.data.sessionsPaused)}
              detail={`${q.data.sessionsActive} đang chơi · ${q.data.sessionsPaused} tạm dừng`}
              icon={Gamepad2}
              tone="brand"
            />
            <Kpi
              label="Máy sẵn sàng"
              value={String(
                Math.max(
                  0,
                  q.data.stationsTotal -
                    q.data.sessionsActive -
                    q.data.sessionsPaused -
                    q.data.stationsMaintenance,
                ),
              )}
              detail={`Trong tổng số ${q.data.stationsTotal} máy`}
              icon={Monitor}
            />
            <Kpi
              label="Máy bảo trì"
              value={String(q.data.stationsMaintenance)}
              detail="Tạm ngừng phục vụ"
              icon={Wrench}
            />
            <Kpi
              label="Doanh thu hôm nay"
              value={formatVnd(q.data.revenueTodayVnd)}
              detail="Tiền giờ & gọi món đã thu"
              icon={CircleDollarSign}
              tone="brand"
              money
            />
            <Kpi
              label="Cảnh báo đang mở"
              value={String(q.data.openAlerts)}
              detail={q.data.openAlerts ? 'Cần kiểm tra và xử lý' : 'Chưa có cảnh báo mở'}
              icon={ShieldAlert}
              tone={q.data.openAlerts ? 'amber' : undefined}
            />
          </div>
          <OperationsOverview />
        </>
      )}
    </section>
  );
}

function Kpi({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  money,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: 'brand' | 'amber';
  money?: boolean;
}) {
  return (
    <div className={`workspace-kpi ${money ? 'xl:col-span-2 min-[1800px]:col-span-1' : ''}`}>
      <div className="mb-5 flex items-center justify-between gap-2">
        <span className="workspace-muted text-xs font-medium">{label}</span>
        <Icon
          className={`h-[18px] w-[18px] shrink-0 ${tone === 'brand' ? 'text-brand' : tone === 'amber' ? 'text-amber-600' : 'text-slate-400'}`}
          strokeWidth={1.7}
        />
      </div>
      <div className={`workspace-kpi-value ${money ? '!text-3xl' : ''}`}>{value}</div>
      <p className="workspace-muted mt-3 text-xs">{detail}</p>
    </div>
  );
}

function OperationsOverview() {
  const q = useFloorPlan();
  const { can } = useAuth();
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const zones = q.data.zones;
  const openStations = zones.flatMap((z) =>
    z.stations.filter((s) => s.session).map((s) => ({ ...s, zoneName: z.name })),
  );
  return (
    <>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(280px,1fr)]">
        <div className="workspace-panel min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
            <div>
              <h2 className="text-xl font-semibold">Tình trạng phòng máy</h2>
              <p className="workspace-muted mt-1 text-xs">Theo dõi công suất theo từng khu vực</p>
            </div>
            <Link to="/floor" className="flex items-center gap-1.5 text-xs font-medium text-brand">
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[var(--line)] px-5">
            {zones.length ? (
              zones.map((zone) => {
                const used = zone.stations.filter((s) => !!s.session).length;
                const maintenance = zone.stations.filter((s) => sessionState(s) === 'MAINTENANCE').length;
                const percent = zone.stations.length ? Math.round((used * 100) / zone.stations.length) : 0;
                return (
                  <div key={zone.id} className="py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 min-w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] px-2 font-mono text-xs font-semibold">
                          {zone.code}
                        </span>
                        <div>
                          <Link
                            to={`/floor?zone=${zone.id}`}
                            className="text-sm font-semibold hover:underline"
                          >
                            {zone.name}
                          </Link>
                          <p className="workspace-muted mt-1 text-xs">
                            {used} đang sử dụng · {zone.stations.length - used - maintenance} sẵn sàng
                            {maintenance ? ` · ${maintenance} bảo trì` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">
                        {percent}
                        <span className="workspace-muted ml-0.5 text-xs font-normal">%</span>
                      </span>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5" aria-label={`Trạng thái ${zone.name}`}>
                      {zone.stations.map((s) => (
                        <Link
                          key={s.id}
                          to={`/floor?zone=${zone.id}`}
                          title={`${s.code}: ${SESSION_LABEL[sessionState(s)]}`}
                          aria-label={`${s.code}: ${SESSION_LABEL[sessionState(s)]}`}
                          className={`h-[18px] min-w-[12px] flex-1 rounded-[3px] border ${s.session ? (s.session.status === 'PAUSED' ? 'border-amber-400 bg-amber-300' : 'border-brand/50 bg-brand/80') : s.maintenanceStatus === 'MAINTENANCE' ? 'border-amber-400 bg-amber-200 dark:bg-amber-900' : 'border-[var(--line)] bg-[var(--surface-muted)]'}`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="workspace-muted py-8 text-sm">Chưa có khu vực. Tạo phòng máy để bắt đầu.</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 border-t border-[var(--line)] px-5 py-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-sm bg-brand/80" />
              Đang chơi
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-sm border border-[var(--line)] bg-[var(--surface-muted)]" />
              Sẵn sàng
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-sm bg-amber-300" />
              Tạm dừng / bảo trì
            </span>
          </div>
        </div>
        <div className="workspace-panel p-5">
          <h2 className="text-xl font-semibold">Thao tác nhanh</h2>
          <p className="workspace-muted mt-1 text-xs">Các công việc trong ca trực</p>
          <div className="mt-5 space-y-2">
            {can('sessions.operate') && (
              <Shortcut
                to="/floor"
                icon={Play}
                title="Mở phiên chơi"
                description="Chọn máy và bắt đầu phục vụ"
                primary
              />
            )}
            {can('wallet.topup') && (
              <Shortcut
                to="/customers"
                icon={ArrowDownLeft}
                title="Nạp tiền khách hàng"
                description="Tìm hội viên và nạp số dư ví"
              />
            )}
            {can('sessions.read') && (
              <Shortcut
                to="/sessions"
                icon={Clock3}
                title="Quản lý phiên chơi"
                description="Theo dõi thời gian và thanh toán"
              />
            )}
            {can('customers.read') && (
              <Shortcut
                to="/customers"
                icon={Users}
                title="Danh sách khách hàng"
                description="Tra cứu hội viên và thông tin ví"
              />
            )}
          </div>
          <div className="mt-5 flex gap-2.5 border-t border-[var(--line)] pt-4">
            <Armchair className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <p className="workspace-muted text-xs leading-relaxed">
              Trạng thái ghế và phiên chơi được theo dõi riêng trên sơ đồ phòng máy.
            </p>
          </div>
        </div>
      </div>
      <div className="workspace-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold">
              Phiên đang hoạt động{' '}
              <span className="workspace-muted ml-1 text-xs font-normal">({openStations.length})</span>
            </h2>
            <p className="workspace-muted mt-1 text-xs">Các máy đang chơi hoặc tạm dừng</p>
          </div>
          <Link to="/sessions" className="text-xs font-medium text-brand">
            Quản lý phiên
            <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
          </Link>
        </div>
        {openStations.length ? (
          <div className="overflow-x-auto">
            <table className="workspace-table w-full">
              <thead>
                <tr>
                  <th>Máy</th>
                  <th>Khách hàng</th>
                  <th>Khu vực</th>
                  <th>Thời gian chơi</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {openStations.slice(0, 6).map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span className="font-mono font-semibold">{s.code}</span>
                    </td>
                    <td>{s.session!.customerName ?? 'Khách vãng lai'}</td>
                    <td className="workspace-muted">{s.zoneName}</td>
                    <td className="font-mono tabular-nums">{formatDuration(s.session!.elapsedSeconds)}</td>
                    <td>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs ${s.session!.status === 'PAUSED' ? 'text-amber-700 dark:text-amber-300' : 'text-brand'}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {SESSION_LABEL[s.session!.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center px-5 py-9 text-center">
            <Monitor className="mb-3 h-8 w-8 text-slate-300 dark:text-slate-600" strokeWidth={1.2} />
            <p className="text-sm font-medium">Chưa có phiên đang hoạt động</p>
            <p className="workspace-muted mt-1 text-xs">Chọn một máy trống trên sơ đồ để mở phiên mới.</p>
          </div>
        )}
      </div>
    </>
  );
}

function Shortcut({
  to,
  icon: Icon,
  title,
  description,
  primary,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
  primary?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`group flex items-center gap-3 rounded-lg border p-3 transition-colors ${primary ? 'border-brand/25 bg-brand/10 hover:border-brand/50' : 'border-transparent hover:border-[var(--line)] hover:bg-[var(--surface-muted)]'}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${primary ? 'bg-brand/10 text-brand' : 'bg-[var(--surface-muted)] text-slate-500'}`}
      >
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.7} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <p className="workspace-muted mt-0.5 text-xs">{description}</p>
      </div>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
    </Link>
  );
}
