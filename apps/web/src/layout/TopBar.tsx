import { ChevronRight, KeyRound, LogOut, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useTheme } from '../theme/ThemeProvider';
import { NAV_ITEMS } from './nav';
import { brandAssets } from '../components/Brand';

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  STAFF: 'Nhân viên',
  CUSTOMER: 'Khách hàng',
};

export function TopBar({ connected = true }: { connected?: boolean }) {
  const { user, logout, can } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const nav = useNavigate();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const page = NAV_ITEMS.find((item) => item.to === location.pathname);
  return (
    <header className="workspace-topbar sticky top-0 z-30 flex min-h-[80px] items-center justify-between gap-3 border-b border-[var(--line)] px-4 sm:px-6 lg:px-8">
      <img
        src={brandAssets.mark}
        alt="CYBRIX Gaming"
        width={36}
        height={36}
        className="h-11 w-11 shrink-0 object-contain lg:hidden"
      />
      <div className="hidden items-center gap-2 text-xs 2xl:flex">
        <span className="workspace-muted">
          {user?.role === 'CUSTOMER' ? 'Cổng hội viên' : 'Không gian quản lý'}
        </span>
        <ChevronRight className="h-3 w-3 text-slate-300" />
        <span className="font-medium">
          {user?.role === 'CUSTOMER' && location.pathname === '/'
            ? 'Tài khoản của tôi'
            : (page?.label ?? 'Tài khoản')}
        </span>
      </div>
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-between gap-2 sm:flex-none sm:justify-end sm:gap-5">
        <div className="hidden text-right xl:block">
          <div className="text-xs font-medium tabular-nums">
            {now.toLocaleTimeString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
          <div className="workspace-muted mt-0.5 text-xs">
            {now.toLocaleDateString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          </div>
        </div>
        {can('stations.read') && (
          <div className="hidden items-center gap-1.5 text-xs text-slate-500 2xl:flex">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {connected ? 'Cập nhật trực tiếp' : 'Đang kết nối lại'}
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <Link
            to="/account"
            aria-label="Đổi mật khẩu"
            title="Đổi mật khẩu"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <KeyRound className="h-5 w-5" />
          </Link>
        </div>
        <div className="flex items-center gap-2.5 sm:border-l sm:border-[var(--line)] sm:pl-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-brand/15 bg-brand/10 text-xs font-semibold uppercase text-brand">
            {user?.username.slice(0, 2)}
          </span>
          <div className="min-w-0 text-xs">
            <div className="max-w-[120px] truncate font-semibold">{user?.username}</div>
            <div className="workspace-muted mt-0.5 hidden whitespace-nowrap text-xs min-[420px]:block">
              {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/5"
          onClick={async () => {
            await logout();
            nav('/login', { replace: true });
          }}
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
