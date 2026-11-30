import { useQuery } from '@tanstack/react-query';
import { Gamepad2, LogOut, ReceiptText, UserRound } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../auth/AuthProvider';
import { BrandLogo } from '../components/Brand';
import type { ClientState } from '../pages/chat/types';
import { savedStationCode } from '../pages/client/station-binding';
import { useClientHeartbeat } from '../pages/client/useClientHeartbeat';

export function MemberLayout({ connected }: { connected: boolean }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const current = useQuery({
    queryKey: ['client-current', user?.id],
    queryFn: () => apiFetch<ClientState | null>('/client/current'),
    refetchInterval: 10_000,
  });
  const playing = !!current.data?.attached && current.data.status === 'ACTIVE';
  useClientHeartbeat(playing && current.data?.stationCode === savedStationCode(), current.data?.sessionId);
  return (
    <div className="workspace min-h-screen">
      <header className="border-b border-[var(--line)] bg-[var(--surface)] px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <BrandLogo subtitle="KHÔNG GIAN GAME THỦ" />
          <nav aria-label="Dịch vụ hội viên" className="flex flex-wrap gap-2">
            <NavLink to="/client" className="btn-primary">
              <Gamepad2 className="h-5 w-5" />
              Về màn hình máy
            </NavLink>
            <NavLink to="/member" className="btn-secondary">
              <UserRound className="h-5 w-5" />
              Tài khoản
            </NavLink>
            <NavLink to="/orders" className="btn-secondary">
              <ReceiptText className="h-5 w-5" />
              Đơn gọi món
            </NavLink>
            {!playing && (
              <button
                type="button"
                className="btn-secondary"
                disabled={current.isPending || current.isError}
                onClick={async () => {
                  await logout();
                  navigate('/client', { replace: true });
                }}
              >
                <LogOut className="h-5 w-5" />
                Đăng xuất
              </button>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] p-4 sm:p-8">
        <Outlet context={{ chatConnected: connected }} />
      </main>
    </div>
  );
}
