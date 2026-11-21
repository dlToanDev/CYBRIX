import { Outlet } from 'react-router-dom';
import { useEventStream } from '../api/useEventStream';
import { useAuth } from '../auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppLayout() {
  const { can } = useAuth();
  const { connected } = useEventStream(can('stations.read'));
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        {!connected && (
          <div role="status" className="bg-amber-100 px-6 py-2 text-sm text-amber-900">
            Mất kết nối cập nhật thời gian thực — đang tự kết nối lại…
          </div>
        )}
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
