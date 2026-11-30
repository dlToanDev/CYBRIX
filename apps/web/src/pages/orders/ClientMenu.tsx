import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatVnd } from '../../lib/format';
import { OrderCard } from './OrderCard';
import { CATEGORY_LABEL, type MenuCategory, type MenuItem, type ServiceOrder } from './types';
import { MenuImage } from './MenuImage';
import { FoodBanner } from '../../components/ClubMedia';

type CartLine = { item: MenuItem; quantity: number };
type Request = {
  key: string;
  body: { items: { menuItemId: string; quantity: number; expectedPriceVnd: number }[]; note: string };
};

export function ClientMenu({ sessionId, online }: { sessionId: string; online: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [category, setCategory] = useState<MenuCategory | ''>('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [note, setNote] = useState('');
  const [success, setSuccess] = useState('');
  const [retry, setRetry] = useState(false);
  const request = useRef<Request | null>(null);
  const menu = useQuery({
    queryKey: ['menu', user?.id],
    queryFn: () => apiFetch<MenuItem[]>('/menu'),
    refetchInterval: 15_000,
  });
  const orders = useQuery({
    queryKey: ['orders', 'client', user?.id, sessionId],
    queryFn: () =>
      apiFetch<{ items: ServiceOrder[]; total: number }>(`/orders?sessionId=${sessionId}&limit=5`),
    refetchInterval: 5000,
  });
  const send = useMutation({
    mutationFn: () => {
      if (!request.current)
        request.current = {
          key: newIdempotencyKey(),
          body: {
            items: cart.map((c) => ({
              menuItemId: c.item.id,
              quantity: c.quantity,
              expectedPriceVnd: c.item.priceVnd,
            })),
            note: note.trim(),
          },
        };
      return apiFetch<ServiceOrder>('/orders', {
        method: 'POST',
        idempotencyKey: request.current.key,
        json: request.current.body,
      });
    },
    onSuccess: (order) => {
      request.current = null;
      setRetry(false);
      setCart([]);
      setNote('');
      setSuccess(`Đã gửi đơn ${order.code}. Quầy sẽ giao món đến máy của bạn.`);
      void qc.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (e) => {
      const uncertain = !(e instanceof ApiError) || e.status === 0 || e.status >= 500;
      setRetry(uncertain);
      if (!uncertain) request.current = null;
      void qc.invalidateQueries({ queryKey: ['menu'] });
    },
  });
  const locked = send.isPending || retry;
  function change(item: MenuItem, delta: number) {
    if (locked) return;
    setSuccess('');
    send.reset();
    setCart((rows) => {
      const existing = rows.find((r) => r.item.id === item.id);
      if (!existing) return delta > 0 && rows.length < 30 ? [...rows, { item, quantity: 1 }] : rows;
      return rows
        .map((r) => (r.item.id === item.id ? { ...r, quantity: Math.min(99, r.quantity + delta) } : r))
        .filter((r) => r.quantity > 0);
    });
  }
  const total = cart.reduce((sum, c) => sum + c.item.priceVnd * c.quantity, 0);
  const visible = menu.data?.filter(
    (i) =>
      (!category || i.category === category) &&
      i.name.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')),
  );

  return (
    <div className="space-y-6">
      <FoodBanner />
      <div>
        <h2 className="text-xl font-bold">Hôm nay bạn dùng gì?</h2>
        <p className="mt-1 text-xs text-slate-500">
          Chọn món, gửi đơn và nhận tại máy. Thanh toán tiền mặt riêng tại quầy.
        </p>
      </div>
      {!online && (
        <p role="status" className="rounded-lg bg-amber-500/10 p-3 text-sm">
          Đang mất kết nối với máy. Bạn có thể xem menu và chờ kết nối lại để gửi đơn.
        </p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-4 h-5 w-5 text-slate-400" />
            <input
              aria-label="Tìm món"
              className="input !pl-10"
              placeholder="Tìm món yêu thích…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Danh mục món">
            {([['', 'Tất cả'], ...Object.entries(CATEGORY_LABEL)] as [MenuCategory | '', string][]).map(
              ([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={category === value}
                  className={category === value ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setCategory(value)}
                >
                  {label}
                </button>
              ),
            )}
          </div>
          {menu.isPending ? (
            <LoadingState />
          ) : menu.isError ? (
            <ErrorState error={menu.error} onRetry={() => void menu.refetch()} />
          ) : !visible?.length ? (
            <EmptyState message="Chưa có món phù hợp" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {visible.map((item) => {
                const inCart = cart.find((c) => c.item.id === item.id);
                return (
                  <article
                    key={item.id}
                    className={`workspace-panel flex flex-col p-5 ${!item.available ? 'opacity-65' : ''}`}
                    aria-label={`Món ${item.name}`}
                  >
                    <MenuImage
                      src={item.imageUrl}
                      name={item.name}
                      category={item.category}
                      className="mb-4"
                    />
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {CATEGORY_LABEL[item.category]}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold">{item.name}</h3>
                    <p className="mt-1 flex-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-500">
                      {item.description || 'Phục vụ tại máy'}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-2">
                      <strong className="tabular-nums">{formatVnd(item.priceVnd)}</strong>
                      <button
                        type="button"
                        className="btn-primary !p-2"
                        aria-label={`Thêm ${item.name}`}
                        disabled={
                          !item.available ||
                          locked ||
                          (inCart?.quantity ?? 0) >= 99 ||
                          (!inCart && cart.length >= 30)
                        }
                        onClick={() => change(item, 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    {!item.available && (
                      <p className="mt-2 text-xs font-semibold text-rose-600">Tạm hết món</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
        <aside className="workspace-panel space-y-4 p-5 xl:sticky xl:top-5">
          <h3 className="flex items-center gap-2 font-semibold">
            <ShoppingBag className="h-5 w-5" />
            Giỏ hàng{' '}
            <span className="ml-auto text-xs text-slate-500">
              {cart.reduce((n, c) => n + c.quantity, 0)} món
            </span>
          </h3>
          {!cart.length ? (
            <p className="py-8 text-center text-sm text-slate-500">Thêm món để bắt đầu gọi.</p>
          ) : (
            <ul className="space-y-4">
              {cart.map((c) => (
                <li key={c.item.id} className="space-y-2 border-b border-[var(--line)] pb-3">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{c.item.name}</span>
                    <button
                      aria-label={`Xóa ${c.item.name}`}
                      className="text-slate-400 hover:text-rose-500"
                      disabled={locked}
                      onClick={() => change(c.item, -c.quantity)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        aria-label={`Giảm ${c.item.name}`}
                        className="btn-secondary !p-1.5"
                        disabled={locked}
                        onClick={() => change(c.item, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span aria-label={`Số lượng ${c.item.name}`} className="text-sm tabular-nums">
                        {c.quantity}
                      </span>
                      <button
                        aria-label={`Tăng ${c.item.name}`}
                        className="btn-secondary !p-1.5"
                        disabled={locked || c.quantity >= 99}
                        onClick={() => change(c.item, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-sm tabular-nums">{formatVnd(c.item.priceVnd * c.quantity)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <label className="block text-xs font-medium">
            Ghi chú cho quầy
            <textarea
              aria-label="Ghi chú gọi món"
              className="input mt-2"
              rows={3}
              maxLength={500}
              placeholder="Ít đá, không cay…"
              value={note}
              disabled={locked}
              onChange={(e) => {
                setNote(e.target.value);
                send.reset();
              }}
            />
          </label>
          <div className="flex justify-between border-t border-[var(--line)] pt-4">
            <span className="text-sm">Tổng tiền món</span>
            <strong className="text-xl tabular-nums">{formatVnd(total)}</strong>
          </div>
          <button
            className="btn-primary w-full justify-center"
            disabled={!cart.length || !online || send.isPending}
            onClick={() => {
              if (!send.isPending) send.mutate();
            }}
          >
            {send.isPending ? 'Đang gửi đơn…' : retry ? 'Thử gửi lại cùng đơn' : 'Gửi đơn đến quầy'}
          </button>
          <p className="text-xs leading-relaxed text-slate-500">
            Quầy nhận đơn rồi mới chuẩn bị. Tiền món không tự trừ ví và được thu riêng với tiền giờ chơi.
          </p>
          {send.isError && (
            <p role="alert" className="field-error">
              {send.error instanceof ApiError ? send.error.message : 'Gửi đơn thất bại'}
            </p>
          )}
          {retry && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Chưa xác nhận được kết quả. Hãy thử gửi lại cùng đơn để tránh đặt trùng.
            </p>
          )}
          {success && (
            <p role="status" className="text-sm text-success">
              {success}
            </p>
          )}
        </aside>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Đơn trong phiên này</h3>
          <Link to="/orders" className="text-xs font-semibold text-brand">
            Xem tất cả đơn
          </Link>
        </div>
        {orders.isPending ? (
          <LoadingState />
        ) : orders.isError ? (
          <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
        ) : !orders.data.items.length ? (
          <EmptyState message="Bạn chưa gọi món trong phiên này" />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {orders.data.items.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
