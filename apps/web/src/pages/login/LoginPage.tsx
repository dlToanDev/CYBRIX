import { type FormEvent, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';

const GENERIC = 'Tên đăng nhập hoặc mật khẩu không đúng';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErr, setFieldErr] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const fe: typeof fieldErr = {};
    if (!username.trim()) fe.username = 'Vui lòng nhập tên đăng nhập';
    if (!password) fe.password = 'Vui lòng nhập mật khẩu';
    setFieldErr(fe);
    if (fe.username || fe.password) return;
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
      const from = (loc.state as { from?: string } | null)?.from;
      nav(from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError('Bạn thử quá nhiều lần, vui lòng thử lại sau ít phút');
      else if (err instanceof ApiError && err.status === 401) setError(GENERIC);
      else setError(err instanceof ApiError ? err.message : 'Không kết nối được máy chủ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <form onSubmit={onSubmit} noValidate className="w-full max-w-sm space-y-4 rounded-lg bg-white p-6 shadow">
        <h1 className="text-xl font-bold text-blue-700">CyberGuard — Đăng nhập</h1>
        {error && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        <div>
          <label htmlFor="username" className="label">
            Tên đăng nhập
          </label>
          <input id="username" className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          {fieldErr.username && <p className="field-error">{fieldErr.username}</p>}
        </div>
        <div>
          <label htmlFor="password" className="label">
            Mật khẩu
          </label>
          <input
            id="password"
            type="password"
            className="input"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {fieldErr.password && <p className="field-error">{fieldErr.password}</p>}
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full">
          Đăng nhập
        </button>
      </form>
    </div>
  );
}
