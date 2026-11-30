import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Customer } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { ErrorState, LoadingState } from '../../components/States';
import { useToast } from '../../components/Toast';

export function CustomerIdentityDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const identity = useQuery({
    queryKey: ['customer-identity', customer.id],
    queryFn: () => apiFetch<{ citizenId: string | null }>(`/customers/${customer.id}/identity`),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const value = draft ?? identity.data?.citizenId ?? '';
  const mut = useMutation({
    mutationFn: (citizenId: string | null) =>
      apiFetch<Customer>(`/customers/${customer.id}`, { method: 'PATCH', json: { citizenId } }),
    gcTime: 0,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      toast('success', 'Đã cập nhật CCCD khách hàng');
      onClose();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Không cập nhật được CCCD'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (identity.isPending || identity.isError || mut.isPending) return;
    const normalized = value.trim();
    if (customer.hasPortalAccount && !normalized)
      return setError('Khách đã có tài khoản cần có CCCD trong hồ sơ');
    if (normalized && !/^[0-9]{12}$/.test(normalized)) return setError('CCCD phải gồm đúng 12 chữ số');
    setError('');
    mut.mutate(normalized || null);
  }
  return (
    <Dialog
      title="CCCD khách hàng"
      onClose={() => {
        if (!mut.isPending) onClose();
      }}
    >
      <p className="workspace-muted mb-4 text-sm">
        Cập nhật CCCD cho <strong className="text-[var(--ink)]">{customer.displayName}</strong>.
      </p>
      {identity.isPending ? (
        <LoadingState />
      ) : identity.isError ? (
        <ErrorState error={identity.error} onRetry={() => void identity.refetch()} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4" autoComplete="off">
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"
            >
              {error}
            </p>
          )}
          <fieldset disabled={mut.isPending} className="space-y-4">
            <div>
              <label htmlFor="customer-citizen-id" className="label">
                CCCD
              </label>
              <div className="relative">
                <input
                  id="customer-citizen-id"
                  className="input !pr-11 font-mono"
                  type={visible ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={12}
                  autoComplete="off"
                  placeholder="12 chữ số"
                  value={value}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={visible ? 'Ẩn CCCD' : 'Hiện CCCD'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400"
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <p className="workspace-muted text-xs leading-relaxed">
              Nhập đúng 12 chữ số theo giấy tờ.{' '}
              {customer.hasPortalAccount
                ? 'Khách đã có tài khoản cần duy trì CCCD trong hồ sơ.'
                : 'Để trống để gỡ số đã lưu.'}{' '}
              Danh sách khách chỉ hiển thị 4 số cuối.
            </p>
            <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-4">
              <button type="button" className="btn-secondary" onClick={onClose}>
                Hủy
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={value === (identity.data.citizenId ?? '')}
              >
                {mut.isPending ? 'Đang lưu…' : 'Lưu CCCD'}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </Dialog>
  );
}
