import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { formatLocal } from '../../lib/format';

export interface UserRow {
  id: string;
  username: string;
  email: string | null;
  role: string;
  status: 'ACTIVE' | 'LOCKED';
  createdAt: string;
}

export function UsersPage() {
  const { user: me, can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, setConfirm] = useState<{ user: UserRow; lock: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const q = useQuery({ queryKey: ['users'], queryFn: () => apiFetch<{ items: UserRow[]; total: number }>('/users?limit=100') });

  const lockMut = useMutation({
    mutationFn: ({ user, lock }: { user: UserRow; lock: boolean }) =>
      apiFetch<UserRow>(`/users/${user.id}/${lock ? 'lock' : 'unlock'}`, { method: 'POST' }),
    onSuccess: (u) => {
      toast('success', u.status === 'LOCKED' ? `Đã khóa ${u.username}` : `Đã mở khóa ${u.username}`);
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast('error', e instanceof ApiError ? e.message : 'Thao tác thất bại'),
    onSettled: () => setConfirm(null),
  });

  const manage = can('users.manage');

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Người dùng</h1>
        {manage && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            Tạo tài khoản
          </button>
        )}
      </div>

      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.items.length === 0 ? (
        <EmptyState message="Chưa có tài khoản nào" />
      ) : (
        <DataTable
          caption="Danh sách tài khoản"
          rows={q.data.items}
          rowKey={(r) => r.id}
          columns={[
            { header: 'Tên đăng nhập', cell: (r) => r.username },
            { header: 'Email', cell: (r) => r.email ?? '—' },
            { header: 'Vai trò', cell: (r) => r.role },
            { header: 'Trạng thái', cell: (r) => <StatusBadge status={r.status} /> },
            { header: 'Tạo lúc', cell: (r) => formatLocal(r.createdAt) },
            {
              header: 'Thao tác',
              cell: (r) =>
                manage && r.id !== me?.id ? (
                  <button type="button" className="btn-secondary" onClick={() => setConfirm({ user: r, lock: r.status === 'ACTIVE' })}>
                    {r.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}
                  </button>
                ) : null,
            },
          ]}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.lock ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
          danger={confirm.lock}
          busy={lockMut.isPending}
          message={
            confirm.lock ? (
              <>
                Khóa <strong>{confirm.user.username}</strong>? Mọi phiên đăng nhập của tài khoản sẽ bị đăng xuất ngay.
              </>
            ) : (
              <>
                Mở khóa <strong>{confirm.user.username}</strong>?
              </>
            )
          }
          onCancel={() => setConfirm(null)}
          onConfirm={() => lockMut.mutate(confirm)}
        />
      )}
      {creating && <CreateUserDialog onClose={() => setCreating(false)} />}
    </section>
  );
}

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState({ username: '', password: '', roleCode: 'STAFF' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [apiErr, setApiErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () => apiFetch<UserRow>('/users', { method: 'POST', json: form }),
    onSuccess: (u) => {
      toast('success', `Đã tạo ${u.username}`);
      void qc.invalidateQueries({ queryKey: ['users'] });
      onClose();
    },
    onError: (e) => setApiErr(e instanceof ApiError ? e.message : 'Tạo thất bại'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (!/^[a-z0-9_.]{3,32}$/.test(form.username.trim().toLowerCase())) fe.username = 'Tên đăng nhập 3–32 ký tự: chữ thường, số, "_" hoặc "."';
    if (form.password.length < 10) fe.password = 'Mật khẩu tối thiểu 10 ký tự';
    else if (form.username && form.password.toLowerCase().includes(form.username.toLowerCase())) fe.password = 'Mật khẩu không được chứa tên đăng nhập';
    setErr(fe);
    if (Object.keys(fe).length === 0) mut.mutate();
  }

  return (
    <Dialog title="Tạo tài khoản" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        {apiErr && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-sm text-rose-700">
            {apiErr}
          </p>
        )}
        <div>
          <label htmlFor="new-username" className="label">
            Tên đăng nhập
          </label>
          <input id="new-username" className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          {err.username && <p className="field-error">{err.username}</p>}
        </div>
        <div>
          <label htmlFor="new-password" className="label">
            Mật khẩu
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            className="input"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {err.password && <p className="field-error">{err.password}</p>}
        </div>
        <div>
          <label htmlFor="new-role" className="label">
            Vai trò
          </label>
          <select id="new-role" className="input" value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })}>
            <option value="STAFF">Nhân viên</option>
            <option value="ADMIN">Quản trị</option>
            <option value="CUSTOMER">Khách hàng</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={mut.isPending}>
            Tạo
          </button>
        </div>
      </form>
    </Dialog>
  );
}
