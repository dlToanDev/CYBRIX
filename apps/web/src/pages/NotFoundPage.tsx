import { Home, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage({ title = 'Không tìm thấy trang' }: { title?: string }) {
  return (
    <section className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500 ring-1 ring-inset ring-blue-500/20">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
        {title}
      </h1>
      <p className="mt-1.5 max-w-sm text-xs text-slate-500 dark:text-zinc-400">
        Đường dẫn bạn yêu cầu không tồn tại hoặc bạn không có đủ quyền truy cập tài nguyên này.
      </p>
      <Link
        to="/"
        className="btn-primary mt-5 !px-4 !py-2 text-xs font-semibold"
      >
        <Home className="h-3.5 w-3.5" />
        <span>Về trang tổng quan</span>
      </Link>
    </section>
  );
}
