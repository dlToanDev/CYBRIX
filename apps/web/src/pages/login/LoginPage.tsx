import { AlertCircle, ArrowRight, Eye, EyeOff, Footprints, Lock, Moon, Sun, User } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { BrandLogo, RoomPhoto } from '../../components/Brand';

const GENERIC = 'Tên đăng nhập hoặc mật khẩu không đúng';

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErr, setFieldErr] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState<'arena' | 'lounge'>('arena');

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
      if (err instanceof ApiError && err.status === 429)
        setError('Bạn thử quá nhiều lần, vui lòng thử lại sau ít phút');
      else if (err instanceof ApiError && err.status === 401) setError(GENERIC);
      else setError(err instanceof ApiError ? err.message : 'Không kết nối được máy chủ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="workspace grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <aside className="brand-hero relative isolate flex min-h-[310px] flex-col justify-between overflow-hidden bg-[#061326] p-7 text-white sm:min-h-[360px] sm:p-10 lg:min-h-screen lg:p-12 xl:p-16">
        <div className="absolute inset-0 -z-20">
          <RoomPhoto key={room} room={room} eager className="brightness-90 saturate-[0.8]" />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#06101f]/70 via-[#06101f]/15 to-[#06101f]/95" />
        <BrandLogo inverse subtitle="PLAY · CONNECT · WIN" />
        <div className="mt-12 lg:mt-40">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.25em] text-sky-200">
            Không gian của game thủ
          </p>
          <h2 className="text-[36px] font-semibold leading-[1.12] tracking-[-0.04em] sm:text-[46px] xl:text-[64px]">
            Vào trận cùng
            <br />
            <span className="text-sky-200">CYBRIX.</span>
          </h2>
          <p className="mt-4 hidden max-w-xs text-sm leading-7 text-slate-300 sm:block">
            Một tài khoản cho giờ chơi, dịch vụ tại máy và những kết nối cùng đồng đội.
          </p>
          <div className="mt-7 flex items-center justify-between gap-4 border-t border-white/20 pt-4 lg:mt-10">
            <span className="text-xs font-medium tracking-[0.08em] text-slate-300">
              CYBRIX GAMING<span className="mx-2 text-white/30">/</span>
              {room === 'arena' ? 'GÓC PHÒNG MÁY' : 'KHÔNG GIAN GAMING'}
            </span>
            <div className="flex gap-1.5" aria-label="Chọn ảnh phòng máy">
              {(['arena', 'lounge'] as const).map((value, index) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRoom(value)}
                  aria-label={`Xem không gian ${index + 1}`}
                  aria-pressed={room === value}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-xs transition-colors ${room === value ? 'border-white bg-white text-slate-950' : 'border-white/30 text-white hover:bg-white/10'}`}
                >
                  0{index + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
      <div className="relative flex items-center justify-center px-6 py-16 sm:px-10 lg:min-h-screen">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
          className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface)] text-slate-500"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <div className="w-full max-w-[460px]">
          <p className="workspace-eyebrow mb-3">Chào mừng trở lại</p>
          <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Đăng nhập</h1>
          <p className="workspace-muted mt-3 text-sm leading-6">
            Vào tài khoản hội viên hoặc không gian quản lý phòng máy của bạn.
          </p>
          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div>
              <label htmlFor="username" className="label">
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-4 h-5 w-5 text-slate-400" />
                <input
                  id="username"
                  className="input !pl-10"
                  autoComplete="username"
                  placeholder="Nhập tên đăng nhập"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              {fieldErr.username && <p className="field-error">{fieldErr.username}</p>}
            </div>
            <div>
              <label htmlFor="password" className="label">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-4 h-5 w-5 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="input !pl-10 !pr-10"
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErr.password && <p className="field-error">{fieldErr.password}</p>}
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full !py-3">
              <span>{busy ? 'Đang xác thực…' : 'Đăng nhập'}</span>
              <ArrowRight className="ml-auto h-4 w-4" />
            </button>
          </form>
          <Link to="/client" className="btn-secondary mt-4 w-full justify-center">
            <Footprints className="h-5 w-5" />
            Chọn máy trong phòng 3D
          </Link>
          <p className="workspace-muted mt-8 border-t border-[var(--line)] pt-5 text-xs leading-6">
            Cần cấp tài khoản hoặc hỗ trợ truy cập?
            <br />
            Liên hệ nhân viên tại quầy CYBRIX.
          </p>
        </div>
      </div>
    </div>
  );
}
