import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Customer } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { credentialError, generatePassword, Handover } from './CustomerDialogs';

export function ResetCustomerPasswordDialog({
  customer,
  username,
  onClose,
  onChanged,
}: {
  customer: Customer;
  username: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [form, setForm] = useState(() => {
    const password = generatePassword();
    return { password, confirm: password };
  });
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ username: string; password: string; locked: boolean } | null>(null);
  const mut = useMutation({
    gcTime: 0,
    mutationFn: (newPassword: string) =>
      apiFetch<{ username: string; status: 'ACTIVE' | 'LOCKED' }>(
        `/customers/${customer.id}/account/reset-password`,
        { method: 'POST', json: { newPassword } },
      ),
    onSuccess: (account, password) => {
      setResult({ username: account.username, password, locked: account.status === 'LOCKED' });
      setForm({ password: '', confirm: '' });
      onChanged();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Không đặt lại được mật khẩu'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const invalid = credentialError({ username, password: form.password });
    if (invalid) return setError(invalid);
    if (form.password !== form.confirm) return setError('Hai mật khẩu không khớp');
    setError('');
    mut.mutate(form.password);
  }
  if (result)
    return (
      <Handover
        receipt={{ displayName: customer.displayName, username: result.username, password: result.password }}
        reset
        locked={result.locked}
        onClose={onClose}
      />
    );
  return (
    <Dialog
      title="Đặt lại mật khẩu khách"
      onClose={() => {
        if (!mut.isPending) onClose();
      }}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="workspace-muted text-sm">
          Đặt mật khẩu mới cho <strong className="text-[var(--ink)]">{customer.displayName}</strong> ·{' '}
          <span className="font-mono">{username}</span>.
        </p>
        <p className="workspace-muted text-xs leading-relaxed">
          Các phiên đăng nhập hiện tại của khách sẽ bị đăng xuất. Bạn sẽ nhận thông tin để bàn giao sau khi
          lưu.
        </p>
        {error && (
          <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        <fieldset disabled={mut.isPending} className="space-y-4">
          <div>
            <label htmlFor="reset-customer-password" className="label">
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="reset-customer-password"
                className="input !pr-11 font-mono"
                type={visible ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={128}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                aria-label={visible ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400"
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="confirm-customer-password" className="label">
              Nhập lại mật khẩu mới
            </label>
            <input
              id="confirm-customer-password"
              className="input font-mono"
              type="password"
              autoComplete="new-password"
              maxLength={128}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
          </div>
          <button
            type="button"
            className="flex items-center gap-1.5 text-xs font-medium text-brand"
            onClick={() => {
              const password = generatePassword();
              setForm({ password, confirm: password });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sinh mật khẩu khác
          </button>
          <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-4">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-primary">
              {mut.isPending ? 'Đang lưu…' : 'Đặt lại mật khẩu'}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
