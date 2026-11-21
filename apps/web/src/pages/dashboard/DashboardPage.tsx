import { useAuth } from '../../auth/AuthProvider';

export function DashboardPage() {
  const { user } = useAuth();
  return (
    <section>
      <h1 className="text-xl font-semibold">Tổng quan</h1>
      <p className="mt-2 text-slate-600">Xin chào {user?.username}. Số liệu vận hành sẽ hiển thị ở đây.</p>
    </section>
  );
}
