import { useDashboard } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DemoBadge } from '../../components/DemoBadge';
import { ErrorState, LoadingState } from '../../components/States';
import { formatVnd } from '../../lib/format';

export function DashboardPage() {
  const { user, can } = useAuth();
  const q = useDashboard();
  if (!can('sessions.read')) {
    return (
      <section>
        <h1 className="text-xl font-semibold">Tổng quan</h1>
        <p className="mt-2 text-slate-600">Xin chào {user?.username}.</p>
      </section>
    );
  }
  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-xl font-semibold">Tổng quan</h1>
        {q.data?.isDemoData && <DemoBadge />}
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Kpi label="Phiên đang chơi" value={String(q.data.sessionsActive + q.data.sessionsPaused)} />
          <Kpi label="Máy trống" value={String(q.data.stationsTotal - q.data.sessionsActive - q.data.sessionsPaused - q.data.stationsMaintenance)} />
          <Kpi label="Máy bảo trì" value={String(q.data.stationsMaintenance)} />
          <Kpi label="Doanh thu hôm nay" value={formatVnd(q.data.revenueTodayVnd)} />
          <Kpi label="Cảnh báo đang mở" value={String(q.data.openAlerts)} />
        </div>
      )}
    </section>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-xs uppercase text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
