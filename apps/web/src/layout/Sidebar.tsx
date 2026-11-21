import clsx from 'clsx';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { NAV_ITEMS } from './nav';

export function Sidebar() {
  const { can } = useAuth();
  return (
    <nav aria-label="Điều hướng chính" className="w-56 shrink-0 border-r border-slate-200 bg-white p-3">
      <div className="mb-4 px-2 text-lg font-bold text-blue-700">CyberGuard</div>
      <ul className="space-y-1">
        {NAV_ITEMS.filter((i) => !i.permission || can(i.permission)).map((i) => (
          <li key={i.to}>
            <NavLink
              to={i.to}
              end={i.to === '/'}
              className={({ isActive }) =>
                clsx('block rounded-md px-3 py-2 text-sm', isActive ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-700 hover:bg-slate-100')
              }
            >
              {i.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
