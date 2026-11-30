import { useQuery } from '@tanstack/react-query';
import { ClipboardList, RefreshCw, Search, UtensilsCrossed, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { OrderCard } from './OrderCard';
import { ORDER_LABEL, type ServiceOrder } from './types';

export function OrdersPage() {
  const { user, can } = useAuth();
  const staff = can('orders.manage');
  const [params, setParams] = useSearchParams();
  const stationId = params.get('stationId') ?? '';
  const [status, setStatus] = useState(() => {
    const initial = params.get('status') ?? '';
    return Object.hasOwn(ORDER_LABEL, initial) ? initial : '';
  });
  const [unpaid, setUnpaid] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const orders = useQuery({
    queryKey: ['orders', 'list', user?.id, status, unpaid, search, page, stationId],
    queryFn: () =>
      apiFetch<{ items: ServiceOrder[]; total: number }>(
        `/orders?${new URLSearchParams({
          ...(status ? { status } : {}),
          ...(unpaid ? { unpaid: 'true' } : {}),
          ...(stationId ? { stationId } : {}),
          q: search,
          page: String(page),
          limit: '12',
        })}`,
      ),
    refetchInterval: 5000,
  });
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="workspace-eyebrow mb-2">Đồ ăn · Nước uống · Dịch vụ</p>
          <h1 className="workspace-heading">{staff ? 'Đơn gọi món' : 'Đơn gọi món của tôi'}</h1>
          <p className="mt-2 text-xs text-slate-500">
            {staff
              ? 'Nhận đơn, chuẩn bị và giao đến đúng máy. Danh sách tự cập nhật mỗi 5 giây.'
              : 'Theo dõi trạng thái và lịch sử gọi món. Bạn có thể hủy khi quầy chưa nhận đơn.'}
          </p>
        </div>
        {can('menu.manage') ? (
          <Link className="btn-secondary" to="/menu">
            <UtensilsCrossed className="h-4 w-4" />
            Quản lý menu
          </Link>
        ) : (
          !staff && (
            <Link className="btn-primary" to="/client">
              <UtensilsCrossed className="h-4 w-4" />
              Gọi món tại máy
            </Link>
          )
        )}
      </div>
      <div className="workspace-panel flex flex-wrap items-center gap-3 p-3">
        {staff && stationId && (
          <button
            type="button"
            className="btn-secondary !text-xs"
            aria-label="Bỏ lọc máy"
            onClick={() => {
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                next.delete('stationId');
                next.delete('station');
                return next;
              });
              setPage(1);
            }}
          >
            Máy {params.get('station') || 'đã chọn'}
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        {staff && (
          <div className="relative min-w-44 flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input !pl-9"
              aria-label="Tìm đơn theo máy hoặc khách"
              placeholder="Tìm máy, tên khách…"
              value={search}
              maxLength={100}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        )}
        <select
          aria-label="Trạng thái đơn"
          className="input !w-auto"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {Object.entries(ORDER_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={unpaid}
            onChange={(e) => {
              setUnpaid(e.target.checked);
              setPage(1);
            }}
          />
          Chưa thanh toán
        </label>
        <button
          className="btn-secondary ml-auto"
          aria-label="Làm mới đơn"
          onClick={() => void orders.refetch()}
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>
      {orders.isPending ? (
        <LoadingState />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : !orders.data.items.length ? (
        <div className="workspace-panel p-10 text-center">
          <ClipboardList className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <EmptyState message="Chưa có đơn phù hợp" />
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {orders.data.total} đơn · Trang {page}
          </p>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {orders.data.items.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </>
      )}
      {!!orders.data?.total && (
        <div className="flex justify-end gap-2">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Trước
          </button>
          <button
            className="btn-secondary"
            disabled={page * 12 >= orders.data.total}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </button>
        </div>
      )}
    </section>
  );
}
