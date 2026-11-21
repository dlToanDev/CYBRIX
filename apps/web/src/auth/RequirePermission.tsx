import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';

/** Chỉ ẩn/hiện UI — quyền thật do backend kiểm tra. */
export function RequirePermission({ code, children, fallback = null }: { code: string; children: ReactNode; fallback?: ReactNode }) {
  return useAuth().can(code) ? <>{children}</> : <>{fallback}</>;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === 'loading') return <p className="p-8 text-slate-500">Đang tải…</p>;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}
