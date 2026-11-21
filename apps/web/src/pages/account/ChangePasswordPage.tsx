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
      await apiFetch('/auth/change-password', { method: 'POST', json: { currentPassword, newPassword } });
      toast('success', 'Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.');
      setCurrent('');
      setNew('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đổi mật khẩu thất bại');
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-sm space-y-3">
      <h1 className="text-xl font-semibold">Đổi mật khẩu</h1>
      {error && (
        <p role="alert" className="rounded bg-rose-50 p-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      <label htmlFor="cur" className="label">
        Mật khẩu hiện tại
      </label>
      <input id="cur" type="password" autoComplete="current-password" className="input" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} />
      <label htmlFor="new" className="label">
        Mật khẩu mới
      </label>
      <input id="new" type="password" autoComplete="new-password" className="input" value={newPassword} onChange={(e) => setNew(e.target.value)} />
      <button type="submit" className="btn-primary">
        Lưu
      </button>
    </form>
  );
}
