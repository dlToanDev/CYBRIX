import { Link } from 'react-router-dom';

export function NotFoundPage({ title = 'Không tìm thấy trang' }: { title?: string }) {
  return (
    <section className="py-16 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <Link to="/" className="mt-4 inline-block text-blue-700 hover:underline">
        Về trang tổng quan
      </Link>
    </section>
  );
}
