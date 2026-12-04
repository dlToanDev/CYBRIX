import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { NAV_ITEMS } from './nav';
import { BrandLogo, RoomPhoto } from '../components/Brand';

const GROUPS = [
  {
    title: 'Vận hành',
    paths: ['/', '/floor', '/sessions', '/customers', '/qr-payments', '/chat', '/orders'],
  },
  { title: 'Quản lý', paths: ['/stations', '/pricing', '/users', '/menu', '/announcements'] },
  { title: 'Giám sát & báo cáo', paths: ['/security', '/cameras', '/automation', '/analytics', '/analytics/experiments'] },
];

export function Sidebar() {
  const { can, user } = useAuth();
  const member = user?.role === 'CUSTOMER';
  return (
    <nav
      aria-label="Điều hướng chính"
      className="workspace-sidebar flex w-full min-w-0 shrink-0 flex-col lg:sticky lg:top-0 lg:h-screen lg:w-[272px]"
    >
      <div className="sidebar-brand hidden h-[102px] shrink-0 items-center px-4 text-white lg:flex">
        <BrandLogo inverse subtitle={member ? 'TÀI KHOẢN HỘI VIÊN' : 'QUẢN LÝ PHÒNG MÁY'} />
      </div>
      <div className="workspace-sidebar-scroll flex min-h-0 flex-1 gap-1 overflow-x-auto px-3 py-2 lg:block lg:space-y-6 lg:overflow-x-hidden lg:overflow-y-auto lg:px-5 lg:py-3">
        {GROUPS.map((group) => {
          const items = NAV_ITEMS.filter(
            (i) =>
              group.paths.includes(i.to) &&
              (!i.permission || can(i.permission) || (member && ['/chat', '/orders'].includes(i.to))),
          );
          if (!items.length) return null;
          return (
            <div key={group.title} className="shrink-0">
              <div className="mb-2 hidden px-3 text-xs font-medium uppercase tracking-[0.13em] text-[#789bc0] lg:block">
                {member ? 'Hội viên' : group.title}
              </div>
              <ul className="flex gap-1 lg:block lg:space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to} className="shrink-0">
                      <NavLink to={item.to} end={item.to === '/' || item.to === '/analytics'} className="workspace-navlink">
                        <Icon className="h-5 w-5 shrink-0" strokeWidth={1.7} />
                        <span className="whitespace-nowrap">
                          {member && item.to === '/' ? 'Tài khoản của tôi' : item.label}
                        </span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="hidden shrink-0 p-5 lg:block">
        {member && (
          <div className="overflow-hidden rounded-xl border border-[#1c3b5d] bg-[#091a30]">
            <div className="h-[120px]">
              <RoomPhoto room="lounge" decorative sizes="232px" className="opacity-80" />
            </div>
            <div className="p-3.5">
              <p className="text-xs font-semibold text-white">Hẹn bạn ở CYBRIX.</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9bb8d6]">
                Giờ chơi, số dư và dịch vụ tại máy.
              </p>
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#789bc0]">
          <span>CYBRIX</span>
          <span>{member ? 'Cổng hội viên' : 'Quản lý phòng máy'}</span>
        </div>
      </div>
    </nav>
  );
}
