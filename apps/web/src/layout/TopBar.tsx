import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';

const ROLE_LABEL: Record<string, string> = { ADMIN: 'Quản trị', STAFF: 'Nhân viên', CUSTOMER: 'Khách hàng' };

export function TopBar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <header className="flex h-14 items-center justify-end gap-4 border-b border-slate-200 bg-white px-6 text-sm">
      <span>
        <strong>{user?.username}</strong> · {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
      </span>
      <Link to="/account" className="text-blue-700 hover:underline">
        Đổi mật khẩu
      </Link>
      <button
        type="button"
        className="btn-secondary"
        onClick={async () => {
          await logout();
          nav('/login', { replace: true });
        }}
      >
        Đăng xuất
      </button>
    </header>
  );
}
