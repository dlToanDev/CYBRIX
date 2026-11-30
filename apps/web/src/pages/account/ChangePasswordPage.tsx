import { KeyRound, Lock } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useToast } from '../../components/Toast';

export function ChangePasswordPage() {
  const toast = useToast();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 10) return setError('Mật khẩu mới tối thiểu 10 ký tự');
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        json: { currentPassword, newPassword },
      });
      toast('success', 'Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.');
      setCurrent('');
      setNew('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại');
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-white/[0.07] dark:bg-[var(--surface)]">
        <div className="border-b border-slate-100 bg-slate-50/50 p-4 dark:border-white/[0.06] dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h1 className="workspace-heading">
                Đổi mật khẩu
              </h1>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Cập nhật mật khẩu để bảo vệ tài khoản của bạn
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4 p-5 text-sm">
          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="cur" className="label">
              Mật khẩu hiện tại
            </label>
            <input
              id="cur"
              type="password"
              autoComplete="current-password"
              className="input"
              placeholder="••••••••"
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="new" className="label">
              Mật khẩu mới
            </label>
            <input
              id="new"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Tối thiểu 10 ký tự"
              value={newPassword}
              onChange={(e) => setNew(e.target.value)}
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-white/[0.08]">
            <button type="submit" className="btn-primary !text-xs font-semibold">
              <Lock className="h-3.5 w-3.5" />
              <span>Lưu</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
